// src/lib/import/pptx-importer.ts

import JSZip from 'jszip';
import type { Presentation, Slide, SlideElement, Background } from '@/lib/document/types';
import type { ImportResult, ImportWarning } from './types';
import { EMU_PER_POINT } from './types';
import { xmlParser, xmlParserOrdered, emuToPoints, parseColor, parseGradientFill, ensureArray } from './pptx-parser';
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

  // Read source slide dimensions from <p:sldSz cx="..." cy="..."/>
  // Standard 16:9 is cx=9144000 cy=5143500 EMU (720×405pt)
  const sldSz = presentation.sldSz as { '@_cx'?: string; '@_cy'?: string } | undefined;
  const sourceWidthEmu = sldSz?.['@_cx'] ? parseInt(sldSz['@_cx'], 10) : 9144000;
  const sourceHeightEmu = sldSz?.['@_cy'] ? parseInt(sldSz['@_cy'], 10) : 5143500;
  const sourceWidthPt = sourceWidthEmu / EMU_PER_POINT;
  const sourceHeightPt = sourceHeightEmu / EMU_PER_POINT;

  // Scale factors to normalize non-standard slide sizes to our coordinate system
  const scaleX = SLIDE_WIDTH_PT / sourceWidthPt;
  const scaleY = SLIDE_HEIGHT_PT / sourceHeightPt;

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
    const slide = await parseSlide(slideData, i, slidePath, zip, warnings, slideXml, scaleX, scaleY);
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
  slideXml: string,
  scaleX: number,
  scaleY: number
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
  const processChildren = async (children: Array<OrderedElement>) => {
    for (const child of children) {
      const childKeys = Object.keys(child).filter(k => k !== ':@');
      if (childKeys.length === 0) continue;

      const tagName = childKeys[0];

      if (tagName === 'sp') {
        // Shape or text element - use regular parser for this element
        const spChildren = child[tagName] as Array<OrderedElement>;
        const shapeData = xmlParser.parse(`<sp>${serializeOrderedElement(spChildren, child[':@'] as Record<string, unknown> | undefined)}</sp>`).sp;
        const shape = Array.isArray(shapeData) ? shapeData[0] : shapeData;

        // Check if this shape has an image fill (blipFill) — treat as image element
        // blipFill can be at sp level (shape.blipFill) or inside spPr (shape.spPr.blipFill)
        const hasBlipFill = shape?.blipFill || shape?.spPr?.blipFill;
        if (hasBlipFill) {
          // Normalize: move blipFill to top level so convertImageElement can find it
          const imageData = shape.spPr?.blipFill
            ? { ...shape, blipFill: shape.spPr.blipFill }
            : shape;
          const { element, warning } = await convertImageElement(
            imageData as Parameters<typeof convertImageElement>[0],
            slideIndex,
            zIndex++,
            slideRels as Parameters<typeof convertImageElement>[3],
            zip,
            scaleX,
            scaleY
          );
          if (element) {
            elements.push(element);
          }
          if (warning) {
            warnings.push(warning);
          }
          continue;
        }

        if (shape?.txBody) {
          const textElement = convertTextElement(shape as Parameters<typeof convertTextElement>[0], zIndex++, scaleX, scaleY);
          if (textElement) {
            elements.push(textElement);
            continue;
          }
        }

        // Extract raw custGeom XML from ordered data for correct path command ordering
        const custGeomXml = extractCustGeomXml(spChildren);

        const { element, warning } = convertShapeElement(shape as Parameters<typeof convertShapeElement>[0], slideIndex, zIndex++, scaleX, scaleY, custGeomXml);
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
          zip,
          scaleX,
          scaleY
        );
        if (element) {
          elements.push(element);
        }
        if (warning) {
          warnings.push(warning);
        }
      } else if (tagName === 'grpSp') {
        // Group shape — extract group transform, then recursively process children
        const grpChildren = child[tagName] as Array<OrderedElement>;

        // Parse group properties to get transform
        const grpXml = `<grpSp>${serializeOrderedElement(grpChildren, child[':@'] as Record<string, unknown> | undefined)}</grpSp>`;
        const grpData = xmlParser.parse(grpXml).grpSp;
        const grpObj = Array.isArray(grpData) ? grpData[0] : grpData;
        const grpXfrm = grpObj?.grpSpPr?.xfrm;

        // Get group position/size in EMU and child coordinate space
        const grpOffX = parseInt(grpXfrm?.off?.['@_x'] || '0', 10);
        const grpOffY = parseInt(grpXfrm?.off?.['@_y'] || '0', 10);
        const grpExtCx = parseInt(grpXfrm?.ext?.['@_cx'] || '0', 10);
        const grpExtCy = parseInt(grpXfrm?.ext?.['@_cy'] || '0', 10);
        const chOffX = parseInt(grpXfrm?.chOff?.['@_x'] || '0', 10);
        const chOffY = parseInt(grpXfrm?.chOff?.['@_y'] || '0', 10);
        const chExtCx = parseInt(grpXfrm?.chExt?.['@_cx'] || '0', 10);
        const chExtCy = parseInt(grpXfrm?.chExt?.['@_cy'] || '0', 10);

        // Group rotation in degrees (OOXML uses 60000ths of a degree)
        const grpRotRaw = parseInt(grpXfrm?.['@_rot'] || '0', 10);
        const grpRotDeg = grpRotRaw / 60000;

        // Collect child elements before transform
        const preCount = elements.length;
        await processChildren(grpChildren);

        // Apply group transform to newly added elements
        if (chExtCx > 0 && chExtCy > 0 && grpExtCx > 0 && grpExtCy > 0) {
          const grpScaleX = grpExtCx / chExtCx;
          const grpScaleY = grpExtCy / chExtCy;
          const grpOffXPt = emuToPoints(grpOffX) * scaleX;
          const grpOffYPt = emuToPoints(grpOffY) * scaleY;
          const chOffXPt = emuToPoints(chOffX) * scaleX;
          const chOffYPt = emuToPoints(chOffY) * scaleY;
          const grpWidthPt = emuToPoints(grpExtCx) * scaleX;
          const grpHeightPt = emuToPoints(grpExtCy) * scaleY;

          for (let i = preCount; i < elements.length; i++) {
            const el = elements[i];
            // Transform: (childPos - chOff) * grpScale + grpOff
            el.position.x = (el.position.x - chOffXPt) * grpScaleX + grpOffXPt;
            el.position.y = (el.position.y - chOffYPt) * grpScaleY + grpOffYPt;
            el.size.width = el.size.width * grpScaleX;
            el.size.height = el.size.height * grpScaleY;
            if (el.type === 'text') {
              el.style.fontSize = el.style.fontSize * grpScaleY;
            }

            // Apply group rotation: rotate child position around group center
            if (grpRotDeg !== 0) {
              const grpCenterX = grpOffXPt + grpWidthPt / 2;
              const grpCenterY = grpOffYPt + grpHeightPt / 2;
              const elCenterX = el.position.x + el.size.width / 2;
              const elCenterY = el.position.y + el.size.height / 2;

              const rad = (grpRotDeg * Math.PI) / 180;
              const cos = Math.cos(rad);
              const sin = Math.sin(rad);
              const dx = elCenterX - grpCenterX;
              const dy = elCenterY - grpCenterY;

              const rotatedCenterX = grpCenterX + dx * cos - dy * sin;
              const rotatedCenterY = grpCenterY + dx * sin + dy * cos;

              el.position.x = rotatedCenterX - el.size.width / 2;
              el.position.y = rotatedCenterY - el.size.height / 2;
              el.rotation = (el.rotation || 0) + grpRotDeg;
            }
          }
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
  };

  await processChildren(spTreeChildren);

  // Parse background from regular parser data
  const sldArray = ensureArray(slideData.sld);
  const sld = sldArray[0] as Record<string, unknown> | undefined;
  const cSld = sld?.cSld as Record<string, unknown> | undefined;
  const background = parseSlideBackground(cSld);

  return {
    id: uuidv4(),
    background,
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

/**
 * Extract the raw custGeom XML from ordered sp children.
 * We need the raw XML (not parsed) so the path converter can use
 * the ordered parser to preserve command sequence (moveTo, lnTo, cubicBezTo order).
 */
function extractCustGeomXml(spChildren: Array<OrderedElement>): string | undefined {
  // Navigate: sp children -> spPr -> custGeom
  for (const child of spChildren) {
    if (child.spPr) {
      const spPrChildren = child.spPr as Array<OrderedElement>;
      for (const spPrChild of spPrChildren) {
        if (spPrChild.custGeom) {
          const custGeomChildren = spPrChild.custGeom as Array<OrderedElement>;
          const attrs = (spPrChild[':@'] || {}) as Record<string, unknown>;
          return `<custGeom>${serializeOrderedElement(custGeomChildren, attrs)}</custGeom>`;
        }
      }
    }
  }
  return undefined;
}

function parseSlideBackground(cSld: Record<string, unknown> | undefined): Background {
  const bg = cSld?.bg as Record<string, unknown>;
  if (!bg) return { type: 'solid', color: '#FFFFFF' };

  const bgPr = bg.bgPr as Record<string, unknown>;
  if (!bgPr) return { type: 'solid', color: '#FFFFFF' };

  // Check for gradient fill
  if (bgPr.gradFill) {
    const gradient = parseGradientFill(bgPr.gradFill as Record<string, unknown>);
    if (gradient) {
      return { type: 'gradient', gradient };
    }
  }

  // Check for solid fill
  if (bgPr.solidFill) {
    return { type: 'solid', color: parseColor(bgPr.solidFill as Record<string, unknown>) };
  }

  return { type: 'solid', color: '#FFFFFF' };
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
