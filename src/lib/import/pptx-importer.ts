// src/lib/import/pptx-importer.ts

import JSZip from 'jszip';
import type { Presentation, Slide, SlideElement } from '@/lib/document/types';
import type { ImportResult, ImportWarning } from './types';
import { xmlParser, xmlParserOrdered, parseColor, ensureArray } from './pptx-parser';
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
    const slide = await parseSlide(slideData, i, slidePath, zip, warnings, slideXml);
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

// Type for preserveOrder parser output
type OrderedElement = {
  [key: string]: Array<OrderedElement> | string | Record<string, unknown> | undefined;
};

/**
 * Find spTree children in preserveOrder format
 */
function findSpTreeChildren(orderedData: Array<OrderedElement>): Array<OrderedElement> {
  // Navigate: sld -> cSld -> spTree -> children
  for (const item of orderedData) {
    if (item.sld) {
      const sldChildren = item.sld as Array<OrderedElement>;
      for (const sldChild of sldChildren) {
        if (sldChild.cSld) {
          const cSldChildren = sldChild.cSld as Array<OrderedElement>;
          for (const cSldChild of cSldChildren) {
            if (cSldChild.spTree) {
              return cSldChild.spTree as Array<OrderedElement>;
            }
          }
        }
      }
    }
  }
  return [];
}

async function parseSlide(
  slideData: Record<string, unknown>,
  slideIndex: number,
  slidePath: string,
  zip: JSZip,
  warnings: ImportWarning[],
  slideXml: string
): Promise<Slide> {
  const elements: SlideElement[] = [];
  let zIndex = 0;

  // Get slide relationships for images
  const slideRelsPath = slidePath.replace('slides/', 'slides/_rels/') + '.rels';
  const slideRelsXml = await zip.file(slideRelsPath)?.async('string');
  const slideRels = slideRelsXml
    ? ensureArray(xmlParser.parse(slideRelsXml).Relationships?.Relationship)
    : [];

  // Parse with ordered parser to preserve element order (for correct z-index)
  const orderedData = xmlParserOrdered.parse(slideXml) as Array<OrderedElement>;
  const spTreeChildren = findSpTreeChildren(orderedData);

  // Process elements in document order (first = back, last = front)
  for (const child of spTreeChildren) {
    const childKeys = Object.keys(child).filter(k => k !== ':@');
    if (childKeys.length === 0) continue;

    const tagName = childKeys[0];

    if (tagName === 'sp') {
      // Shape or text element - use regular parser for this element
      const shapeData = xmlParser.parse(`<sp>${serializeOrderedElement(child[tagName] as Array<OrderedElement>, child[':@'] as Record<string, unknown> | undefined)}</sp>`).sp;
      const shape = Array.isArray(shapeData) ? shapeData[0] : shapeData;

      if (shape?.txBody) {
        const textElement = convertTextElement(shape as Parameters<typeof convertTextElement>[0], zIndex++);
        if (textElement) {
          elements.push(textElement);
          continue;
        }
      }

      const { element, warning } = convertShapeElement(shape as Parameters<typeof convertShapeElement>[0], slideIndex, zIndex++);
      if (element) {
        elements.push(element);
      }
      if (warning) {
        warnings.push(warning);
      }
    } else if (tagName === 'pic') {
      // Picture element
      const picData = xmlParser.parse(`<pic>${serializeOrderedElement(child[tagName] as Array<OrderedElement>, child[':@'] as Record<string, unknown> | undefined)}</pic>`).pic;
      const pic = Array.isArray(picData) ? picData[0] : picData;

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
    } else if (tagName === 'graphicFrame') {
      // Unsupported element
      const gfData = xmlParser.parse(`<graphicFrame>${serializeOrderedElement(child[tagName] as Array<OrderedElement>, child[':@'] as Record<string, unknown> | undefined)}</graphicFrame>`).graphicFrame;
      const gf = Array.isArray(gfData) ? gfData[0] : gfData;

      const graphic = (gf as { graphic?: { graphicData?: Record<string, unknown> } })?.graphic?.graphicData;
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
    // Skip nvGrpSpPr, grpSpPr and other non-element children
  }

  // Parse background from regular parser data
  const sldArray = ensureArray(slideData.sld);
  const sld = sldArray[0] as Record<string, unknown> | undefined;
  const cSld = sld?.cSld as Record<string, unknown> | undefined;
  const bgColor = parseSlideBackground(cSld);

  return {
    id: uuidv4(),
    background: { type: 'solid', color: bgColor },
    elements,
  };
}

/**
 * Serialize ordered element back to XML string for re-parsing
 * This is a workaround to use existing converters with preserveOrder data
 */
function serializeOrderedElement(children: Array<OrderedElement>, attrs?: Record<string, unknown>): string {
  let result = '';

  // Add attributes to result (these go in the parent tag, handled by caller)
  if (attrs) {
    for (const [key, value] of Object.entries(attrs)) {
      if (key.startsWith('@_')) {
        // Escape XML special characters in attribute values
        const escapedValue = String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        result = ` ${key.slice(2)}="${escapedValue}"` + result;
      }
    }
  }

  // Add children
  for (const child of children) {
    const childKeys = Object.keys(child).filter(k => k !== ':@');
    for (const tagName of childKeys) {
      const childContent = child[tagName];
      const childAttrs = (child[':@'] || {}) as Record<string, unknown>;

      // Handle text nodes (#text in preserveOrder format)
      if (tagName === '#text') {
        // Escape XML special characters in text content
        const textContent = String(childContent).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        result += textContent;
        continue;
      }

      let attrStr = '';
      for (const [key, value] of Object.entries(childAttrs)) {
        if (key.startsWith('@_')) {
          const escapedValue = String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
          attrStr += ` ${key.slice(2)}="${escapedValue}"`;
        }
      }

      if (Array.isArray(childContent) && childContent.length > 0) {
        result += `<${tagName}${attrStr}>${serializeOrderedElement(childContent as Array<OrderedElement>)}</${tagName}>`;
      } else {
        result += `<${tagName}${attrStr}/>`;
      }
    }
  }

  return result;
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
