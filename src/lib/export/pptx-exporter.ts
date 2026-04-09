// src/lib/export/pptx-exporter.ts

import PptxGenJS from 'pptxgenjs';
import JSZip from 'jszip';
import type { Fill, ImageElement, LinearGradient, Presentation, ShapeElement, TextElement } from '@/lib/document/types';

// Convert points to inches (1 inch = 72 points)
function pointsToInches(points: number): number {
  return points / 72;
}

/**
 * Tracks gradient fills that need to be injected via post-processing.
 * PptxGenJS v4.x doesn't support gradient fills in genXmlColorSelection(),
 * so we use unique marker colors as placeholders and replace them in the
 * generated OOXML with proper <a:gradFill> elements.
 */
interface GradientMarker {
  markerColor: string; // Unique hex color used as placeholder (e.g., 'FE0001')
  gradient: LinearGradient;
  transparency: number;
}

/**
 * Tracks path shapes that need custGeom injection via post-processing.
 * PptxGenJS doesn't support custom geometry, so we add rect placeholders
 * with unique marker names and replace them with <a:custGeom> in the OOXML.
 */
interface PathMarker {
  markerName: string;
  pathData: string;
  viewBox: { width: number; height: number };
}

interface BgGradientMarker {
  slideIndex: number; // 0-based slide index
  gradient: LinearGradient;
}

let gradientMarkers: Array<GradientMarker> = [];
let pathMarkers: Array<PathMarker> = [];
let bgGradientMarkers: Array<BgGradientMarker> = [];
let markerCounter = 0;

function resetMarkers() {
  gradientMarkers = [];
  pathMarkers = [];
  bgGradientMarkers = [];
  markerCounter = 0;
}

/**
 * Generate a unique marker color for a gradient shape.
 * Uses colors in the FExxxx range which are unlikely to be used naturally.
 */
function createGradientMarker(gradient: LinearGradient, transparency: number): string {
  markerCounter++;
  // Generate marker colors: FE0001, FE0002, ..., FEFFFF
  const markerColor = `FE${markerCounter.toString(16).padStart(4, '0').toUpperCase()}`;
  gradientMarkers.push({ markerColor, gradient, transparency });
  return markerColor;
}

/**
 * Convert LinearGradient to OOXML <a:gradFill> XML string
 */
function gradientToOoxml(gradient: LinearGradient, transparency: number): string {
  // Build gradient stops
  let gsListXml = '<a:gsLst>';
  for (const stop of gradient.stops) {
    // Position: 0-1 → 0-100000
    const pos = Math.round(stop.position * 100000);
    const color = stop.color.replace('#', '').toUpperCase();

    // Alpha: opacity (0-1) → alpha value (0-100000, where 100000 = fully opaque)
    const opacity = stop.opacity !== undefined ? stop.opacity : (1 - transparency / 100);
    const alpha = Math.round(opacity * 100000);

    let colorInner = '';
    if (alpha < 100000) {
      colorInner = `<a:alpha val="${alpha}"/>`;
    }

    gsListXml += `<a:gs pos="${pos}"><a:srgbClr val="${color}">${colorInner}</a:srgbClr></a:gs>`;
  }
  gsListXml += '</a:gsLst>';

  // Angle: degrees → 60000ths of a degree (OOXML format)
  const ang = Math.round(gradient.angle * 60000);

  return `<a:gradFill>${gsListXml}<a:lin ang="${ang}" scaled="0"/></a:gradFill>`;
}

/**
 * Create a path marker for post-processing.
 * Returns a unique marker name to identify the placeholder rect in the OOXML.
 */
function createPathMarker(element: ShapeElement): string {
  markerCounter++;
  const markerName = `PATHMARKER_${markerCounter}`;
  pathMarkers.push({
    markerName,
    pathData: element.pathData || '',
    viewBox: element.viewBox || { width: 1, height: 1 },
  });
  return markerName;
}

/**
 * Convert SVG path data string back to OOXML <a:custGeom> XML.
 * Parses M, L, C, Q, Z commands from the SVG path.
 */
function svgPathToOoxmlCustGeom(pathData: string, viewBox: { width: number; height: number }): string {
  const commands = parseSvgPath(pathData);
  let pathXml = '';

  for (const cmd of commands) {
    switch (cmd.type) {
      case 'M':
        pathXml += `<a:moveTo><a:pt x="${Math.round(cmd.points[0])}" y="${Math.round(cmd.points[1])}"/></a:moveTo>`;
        break;
      case 'L':
        pathXml += `<a:lnTo><a:pt x="${Math.round(cmd.points[0])}" y="${Math.round(cmd.points[1])}"/></a:lnTo>`;
        break;
      case 'C':
        pathXml += `<a:cubicBezTo>` +
          `<a:pt x="${Math.round(cmd.points[0])}" y="${Math.round(cmd.points[1])}"/>` +
          `<a:pt x="${Math.round(cmd.points[2])}" y="${Math.round(cmd.points[3])}"/>` +
          `<a:pt x="${Math.round(cmd.points[4])}" y="${Math.round(cmd.points[5])}"/>` +
          `</a:cubicBezTo>`;
        break;
      case 'Q':
        pathXml += `<a:quadBezTo>` +
          `<a:pt x="${Math.round(cmd.points[0])}" y="${Math.round(cmd.points[1])}"/>` +
          `<a:pt x="${Math.round(cmd.points[2])}" y="${Math.round(cmd.points[3])}"/>` +
          `</a:quadBezTo>`;
        break;
      case 'Z':
        pathXml += `<a:close/>`;
        break;
    }
  }

  return `<a:custGeom><a:rect b="b" l="l" r="r" t="t"/>` +
    `<a:pathLst><a:path w="${viewBox.width}" h="${viewBox.height}">` +
    pathXml +
    `</a:path></a:pathLst></a:custGeom>`;
}

interface SvgCommand {
  type: 'M' | 'L' | 'C' | 'Q' | 'Z';
  points: number[];
}

/**
 * Parse SVG path data string into commands.
 */
function parseSvgPath(d: string): SvgCommand[] {
  const commands: SvgCommand[] = [];
  // Match command letter followed by optional numbers
  const regex = /([MLCQZ])\s*([-\d.\s,]*)/gi;
  let match;

  while ((match = regex.exec(d)) !== null) {
    const type = match[1].toUpperCase() as SvgCommand['type'];
    const nums = match[2].trim();
    const points = nums ? nums.split(/[\s,]+/).map(Number).filter(n => !isNaN(n)) : [];
    commands.push({ type, points });
  }

  return commands;
}

/**
 * Convert our Fill type to PptxGenJS fill options.
 * For gradients, returns a marker solid fill that will be post-processed.
 */
function getFillOptions(fill: Fill, transparency: number): PptxGenJS.ShapeFillProps {
  if (typeof fill === 'string') {
    // Solid color
    if (fill === 'transparent') {
      return { type: 'none' };
    }
    return {
      color: fill.replace('#', ''),
      transparency,
    };
  }

  // Linear gradient: use a marker color placeholder
  // Post-processing will replace this with proper <a:gradFill> XML
  const markerColor = createGradientMarker(fill, transparency);
  return {
    color: markerColor,
    transparency: 0,
  };
}

/**
 * Post-process the generated PPTX zip to inject:
 * 1. Gradient fills (replace marker solid fills with <a:gradFill>)
 * 2. Custom geometry paths (replace <a:prstGeom prst="rect"> with <a:custGeom>)
 */
async function postProcessPptx(zipData: ArrayBuffer): Promise<Blob> {
  const zip = await JSZip.loadAsync(zipData);

  if (gradientMarkers.length === 0 && pathMarkers.length === 0 && bgGradientMarkers.length === 0) {
    return await zip.generateAsync({ type: 'blob' });
  }

  // Process all slide XML files
  const slideFiles = Object.keys(zip.files).filter(name =>
    name.match(/^ppt\/slides\/slide\d+\.xml$/)
  );

  for (const slidePath of slideFiles) {
    let xml = await zip.file(slidePath)!.async('string');

    // Extract slide number from path (e.g., "ppt/slides/slide1.xml" → 0)
    const slideNumMatch = slidePath.match(/slide(\d+)\.xml$/);
    const slideIdx = slideNumMatch ? parseInt(slideNumMatch[1], 10) - 1 : -1;

    // Inject gradient background
    const bgMarker = bgGradientMarkers.find(m => m.slideIndex === slideIdx);
    if (bgMarker) {
      const gradientXml = gradientToOoxml(bgMarker.gradient, 0);
      // PptxGenJS generates: <p:bg><p:bgPr><a:solidFill><a:srgbClr val="..."/></a:solidFill></p:bgPr></p:bg>
      // Replace the solidFill inside bgPr with gradFill
      xml = xml.replace(
        /<p:bg><p:bgPr><a:solidFill><a:srgbClr val="[^"]*"\/><\/a:solidFill><\/p:bgPr><\/p:bg>/,
        `<p:bg><p:bgPr>${gradientXml}<a:effectLst/></p:bgPr></p:bg>`
      );
    }

    // Inject gradient fills
    for (const marker of gradientMarkers) {
      const markerPattern = new RegExp(
        `<a:solidFill><a:srgbClr val="${marker.markerColor}"/></a:solidFill>`,
        'g'
      );
      const gradientXml = gradientToOoxml(marker.gradient, marker.transparency);
      xml = xml.replace(markerPattern, gradientXml);
    }

    // Inject custom geometry paths
    for (const marker of pathMarkers) {
      // PptxGenJS generates shapes with the marker name in nvSpPr:
      //   <p:cNvPr id="..." name="PATHMARKER_1">...</p:cNvPr>
      // And uses <a:prstGeom prst="rect"><a:avLst></a:avLst></a:prstGeom> as geometry.
      // We replace the prstGeom with custGeom in the shape that has the marker name.
      const custGeomXml = svgPathToOoxmlCustGeom(marker.pathData, marker.viewBox);
      const markerNamePattern = new RegExp(
        `(<p:cNvPr[^>]*name="${marker.markerName}"[\\s\\S]*?</p:cNvPr>)` +
        `([\\s\\S]*?)` +
        `<a:prstGeom prst="rect"><a:avLst[^/]*/?></a:avLst></a:prstGeom>`,
      );
      xml = xml.replace(markerNamePattern, `$1$2${custGeomXml}`);
    }

    zip.file(slidePath, xml);
  }

  return await zip.generateAsync({ type: 'blob' });
}


function addShapeToSlide(pptxSlide: PptxGenJS.Slide, element: ShapeElement): string | null {
  const x = pointsToInches(element.position.x);
  const y = pointsToInches(element.position.y);
  const w = pointsToInches(element.size.width);
  const h = pointsToInches(element.size.height);

  // Convert opacity (0-1) to transparency (0-100, where 100 = fully transparent)
  const transparency = Math.round((1 - element.opacity) * 100);

  // Get fill options (handles both solid colors and gradients)
  const fillOptions = getFillOptions(element.style.fill, transparency);

  const shapeOptions: PptxGenJS.ShapeProps = {
    x,
    y,
    w,
    h,
    fill: fillOptions,
    rotate: element.rotation,
  };

  // Only add line/stroke if strokeWidth > 0
  if (element.style.strokeWidth > 0) {
    shapeOptions.line = {
      color: element.style.stroke.replace('#', ''),
      width: element.style.strokeWidth,
      transparency,
    };
  }

  switch (element.shapeType) {
    case 'rectangle':
      pptxSlide.addShape('rect', shapeOptions);
      break;
    case 'ellipse':
      pptxSlide.addShape('ellipse', shapeOptions);
      break;
    case 'triangle':
      pptxSlide.addShape('triangle', shapeOptions);
      break;
    case 'line':
      pptxSlide.addShape('line', {
        x,
        y,
        w,
        h,
        line: {
          color: element.style.stroke.replace('#', ''),
          width: element.style.strokeWidth || 1,
          transparency,
        },
      });
      break;
    case 'arrow':
      pptxSlide.addShape('rightArrow', shapeOptions);
      break;
    case 'path': {
      // PptxGenJS doesn't support custom geometry, so we add a rect placeholder
      // with a unique marker name and replace it with <a:custGeom> in post-processing
      const markerName = createPathMarker(element);
      pptxSlide.addShape('rect', { ...shapeOptions, objectName: markerName });
      break;
    }
    default:
      return `Unknown shape type: ${element.shapeType}`;
  }

  return null;
}

function addTextToSlide(pptxSlide: PptxGenJS.Slide, element: TextElement) {
  const x = pointsToInches(element.position.x);
  const y = pointsToInches(element.position.y);
  const w = pointsToInches(element.size.width);
  const h = pointsToInches(element.size.height);

  pptxSlide.addText(element.content, {
    x,
    y,
    w,
    h,
    fontSize: element.style.fontSize, // PptxGenJS uses points directly
    fontFace: element.style.fontFamily.replace(' Variable', ''),
    color: element.style.color.replace('#', ''),
    bold: element.style.fontWeight >= 600,
    italic: element.style.fontStyle === 'italic',
    underline: { style: element.style.textDecoration === 'underline' ? 'sng' : 'none' },
    align: element.style.align,
    valign: 'top', // Align text to top of text box
    rotate: element.rotation,
    margin: 0, // Remove default padding
  });
}

function addImageToSlide(pptxSlide: PptxGenJS.Slide, element: ImageElement) {
  const x = pointsToInches(element.position.x);
  const y = pointsToInches(element.position.y);
  const w = pointsToInches(element.size.width);
  const h = pointsToInches(element.size.height);

  // Convert opacity (0-1) to transparency (0-100, where 100 = fully transparent)
  const transparency = Math.round((1 - element.opacity) * 100);

  pptxSlide.addImage({
    data: element.src,
    x,
    y,
    w,
    h,
    rotate: element.rotation,
    transparency,
  });
}

export interface ExportResult {
  warnings: Array<string>;
}

export async function exportToPptx(presentation: Presentation): Promise<ExportResult> {
  const pptx = new PptxGenJS();
  const warnings: Array<string> = [];

  // Reset marker tracking for this export
  resetMarkers();

  pptx.title = presentation.title;
  pptx.layout = 'LAYOUT_16x9';

  for (let slideIndex = 0; slideIndex < presentation.slides.length; slideIndex++) {
    const slide = presentation.slides[slideIndex];
    const pptxSlide = pptx.addSlide();

    // Set background
    if (slide.background.type === 'solid') {
      pptxSlide.background = { color: slide.background.color.replace('#', '') };
    } else if (slide.background.type === 'gradient') {
      // PptxGenJS doesn't support gradient backgrounds directly.
      // Use first stop color as placeholder; gradient will be injected in post-processing.
      const firstColor = slide.background.gradient.stops[0]?.color.replace('#', '') || 'FFFFFF';
      pptxSlide.background = { color: firstColor };
      bgGradientMarkers.push({ slideIndex, gradient: slide.background.gradient });
    }

    // Sort elements by zIndex and add them
    const sortedElements = [...slide.elements].sort((a, b) => a.zIndex - b.zIndex);

    for (const element of sortedElements) {
      switch (element.type) {
        case 'shape': {
          const warning = addShapeToSlide(pptxSlide, element);
          if (warning) {
            warnings.push(`Slide ${slideIndex + 1}: ${warning}`);
          }
          break;
        }
        case 'text':
          addTextToSlide(pptxSlide, element);
          break;
        case 'image':
          addImageToSlide(pptxSlide, element);
          break;
      }
    }
  }

  if (gradientMarkers.length > 0 || pathMarkers.length > 0 || bgGradientMarkers.length > 0) {
    // Generate as arraybuffer, post-process to inject gradients and custom paths, then download
    const zipData = await pptx.write({ outputType: 'arraybuffer' }) as ArrayBuffer;
    const blob = await postProcessPptx(zipData);
    downloadBlob(blob, `${presentation.title}.pptx`);
  } else {
    // No post-processing needed, use standard writeFile
    await pptx.writeFile({ fileName: `${presentation.title}.pptx` });
  }

  return { warnings };
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
