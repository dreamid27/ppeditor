// src/lib/import/pptx-importer.ts

import JSZip from 'jszip';
import type { Presentation, Slide, SlideElement } from '@/lib/document/types';
import type { ImportResult, ImportWarning } from './types';
import { xmlParser, parseColor, ensureArray } from './pptx-parser';
import { convertTextElement } from './converters/text-converter';
import { convertShapeElement } from './converters/shape-converter';
import { convertImageElement } from './converters/image-converter';
import { v4 as uuidv4 } from 'uuid';
import { SLIDE_WIDTH_PT, SLIDE_HEIGHT_PT } from '@/lib/document/defaults';

interface SlideRelationship {
  '@_Id': string;
  '@_Target': string;
  '@_Type': string;
}

export async function importPptx(file: File): Promise<ImportResult> {
  const warnings: ImportWarning[] = [];

  // Load and unzip the PPTX file
  const arrayBuffer = await file.arrayBuffer();
  let zip: JSZip;

  try {
    zip = await JSZip.loadAsync(arrayBuffer);
  } catch {
    throw new Error("This doesn't appear to be a valid PPTX file");
  }

  // Read presentation.xml to get slide order
  const presentationXml = await zip.file('ppt/presentation.xml')?.async('string');
  if (!presentationXml) {
    throw new Error('Could not read presentation data');
  }

  const presentationData = xmlParser.parse(presentationXml);
  const presentation = presentationData.presentation;

  // Get presentation relationships to find slide files
  const presRelsXml = await zip.file('ppt/_rels/presentation.xml.rels')?.async('string');
  if (!presRelsXml) {
    throw new Error('Could not read presentation relationships');
  }

  const presRelsData = xmlParser.parse(presRelsXml);
  const relationships = ensureArray(presRelsData.Relationships?.Relationship) as SlideRelationship[];

  // Get slide IDs from presentation
  const sldIdLst = presentation.sldIdLst;
  const slideIds = ensureArray(sldIdLst?.sldId) as Array<{ '@_id': string }>;

  if (slideIds.length === 0) {
    throw new Error('This presentation has no slides');
  }

  // Parse each slide
  const slides: Slide[] = [];

  for (let i = 0; i < slideIds.length; i++) {
    const slideId = slideIds[i];
    // Note: r:id becomes just @_id after removeNSPrefix
    const rel = relationships.find((r) => r['@_Id'] === slideId['@_id']);
    if (!rel) continue;

    const slidePath = `ppt/${rel['@_Target'].replace('../', '')}`;
    const slideXml = await zip.file(slidePath)?.async('string');
    if (!slideXml) continue;

    const slideData = xmlParser.parse(slideXml);
    const slide = await parseSlide(slideData, i, slidePath, zip, warnings);
    slides.push(slide);
  }

  // Extract title from first slide or use filename
  const title = extractTitle(slides) || file.name.replace('.pptx', '');

  const result: Presentation = {
    id: uuidv4(),
    title,
    slides,
    meta: {
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      slideWidth: SLIDE_WIDTH_PT,
      slideHeight: SLIDE_HEIGHT_PT,
    },
  };

  return { presentation: result, warnings };
}

async function parseSlide(
  slideData: Record<string, unknown>,
  slideIndex: number,
  slidePath: string,
  zip: JSZip,
  warnings: ImportWarning[]
): Promise<Slide> {
  const elements: SlideElement[] = [];
  let zIndex = 0;

  // Get slide relationships for images
  const slideRelsPath = slidePath.replace('slides/', 'slides/_rels/') + '.rels';
  const slideRelsXml = await zip.file(slideRelsPath)?.async('string');
  const slideRels = slideRelsXml
    ? ensureArray(xmlParser.parse(slideRelsXml).Relationships?.Relationship)
    : [];

  // sld may be an array due to isArray config in parser
  const sldArray = ensureArray(slideData.sld);
  const sld = sldArray[0] as Record<string, unknown> | undefined;
  const cSld = sld?.cSld as Record<string, unknown> | undefined;
  const spTree = cSld?.spTree as Record<string, unknown> | undefined;

  if (!spTree) {
    return {
      id: uuidv4(),
      background: { type: 'solid', color: '#FFFFFF' },
      elements: [],
    };
  }

  // Parse pictures FIRST (typically backgrounds, should be at lowest z-index)
  const pictures = ensureArray(spTree.pic) as Array<Record<string, unknown>>;
  for (const pic of pictures) {
    const { element, warning } = await convertImageElement(
      pic as Parameters<typeof convertImageElement>[0],
      slideIndex,
      zIndex++,
      slideRels as Parameters<typeof convertImageElement>[3],
      zip
    );
    if (element) {
      elements.push(element);
    }
    if (warning) {
      warnings.push(warning);
    }
  }

  // Parse shapes (includes text boxes) - these go on top of pictures
  const shapes = ensureArray(spTree.sp) as Array<Record<string, unknown>>;
  for (const shape of shapes) {
    // Check if it's a text element (has txBody)
    if (shape.txBody) {
      const textElement = convertTextElement(shape as Parameters<typeof convertTextElement>[0], zIndex++);
      if (textElement) {
        elements.push(textElement);
        continue;
      }
    }

    // Try as shape
    const { element, warning } = convertShapeElement(shape as Parameters<typeof convertShapeElement>[0], slideIndex, zIndex++);
    if (element) {
      elements.push(element);
    }
    if (warning) {
      warnings.push(warning);
    }
  }

  // Check for unsupported elements
  const graphicFrames = ensureArray(spTree.graphicFrame) as Array<Record<string, unknown>>;
  for (const gf of graphicFrames) {
    const graphic = (gf as { graphic?: { graphicData?: Record<string, unknown> } }).graphic?.graphicData;
    let elementType = 'unknown';

    if (graphic?.tbl) elementType = 'table';
    else if (graphic?.chart) elementType = 'chart';
    else if (graphic?.dgm) elementType = 'SmartArt';

    warnings.push({
      slideIndex,
      type: 'unsupported_element',
      message: `Unsupported element: ${elementType}`,
      elementType,
    });
  }

  // Parse background
  const bgColor = parseSlideBackground(cSld);

  return {
    id: uuidv4(),
    background: { type: 'solid', color: bgColor },
    elements,
  };
}

function parseSlideBackground(cSld: Record<string, unknown> | undefined): string {
  const bg = cSld?.bg as Record<string, unknown>;
  if (!bg) return '#FFFFFF';

  const bgPr = bg.bgPr as Record<string, unknown>;
  if (bgPr?.solidFill) {
    return parseColor(bgPr.solidFill as Record<string, unknown>);
  }

  return '#FFFFFF';
}

function extractTitle(slides: Slide[]): string | null {
  // Try to find title from first slide's first text element
  const firstSlide = slides[0];
  if (!firstSlide) return null;

  const textElement = firstSlide.elements.find((e) => e.type === 'text');
  if (textElement && textElement.type === 'text') {
    const content = textElement.content.split('\n')[0].trim();
    if (content && content.length < 100) {
      return content;
    }
  }

  return null;
}
