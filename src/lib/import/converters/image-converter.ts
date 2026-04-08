// src/lib/import/converters/image-converter.ts

import type { ImageElement } from '@/lib/document/types';
import { emuToPoints } from '../pptx-parser';
import type { ImportWarning } from '../types';
import { v4 as uuidv4 } from 'uuid';
import type JSZip from 'jszip';

interface BlipFill {
  blip?: {
    '@_embed'?: string;
    alphaModFix?: { '@_amt'?: string };
  };
}

interface PicProps {
  off?: { '@_x'?: string; '@_y'?: string };
  ext?: { '@_cx'?: string; '@_cy'?: string };
  '@_rot'?: string;
}

interface PicNode {
  blipFill?: BlipFill;
  spPr?: { xfrm?: PicProps };
}

interface Relationship {
  '@_Id': string;
  '@_Target': string;
  '@_Type': string;
}

export interface ImageConversionResult {
  element: ImageElement | null;
  warning: ImportWarning | null;
}

export async function convertImageElement(
  picNode: PicNode,
  slideIndex: number,
  zIndex: number,
  relationships: Relationship[],
  zip: JSZip,
  scaleX: number = 1,
  scaleY: number = 1
): Promise<ImageConversionResult> {
  const embedId = picNode.blipFill?.blip?.['@_embed'];
  if (!embedId) {
    return { element: null, warning: null };
  }

  // Find the relationship to get the image path
  const rel = relationships.find((r) => r['@_Id'] === embedId);
  if (!rel) {
    return {
      element: null,
      warning: {
        slideIndex,
        type: 'missing_image',
        message: `Could not find image reference: ${embedId}`,
      },
    };
  }

  // Get image path (relative to slide, e.g., "../media/image1.png")
  const imagePath = rel['@_Target'].replace('../', 'ppt/');

  // Read image from zip
  const imageFile = zip.file(imagePath);
  if (!imageFile) {
    return {
      element: null,
      warning: {
        slideIndex,
        type: 'missing_image',
        message: `Image file not found: ${imagePath}`,
      },
    };
  }

  // Convert to base64 data URL
  const imageData = await imageFile.async('base64');
  const extension = imagePath.split('.').pop()?.toLowerCase() || 'png';
  const mimeType = extension === 'jpg' || extension === 'jpeg'
    ? 'image/jpeg'
    : `image/${extension}`;
  const src = `data:${mimeType};base64,${imageData}`;

  // Get position and size
  // Apply scale factors to normalize non-standard slide sizes to our coordinate system
  const xfrm = picNode.spPr?.xfrm;
  const position = {
    x: emuToPoints(xfrm?.off?.['@_x']) * scaleX,
    y: emuToPoints(xfrm?.off?.['@_y']) * scaleY,
  };
  const size = {
    width: emuToPoints(xfrm?.ext?.['@_cx']) * scaleX,
    height: emuToPoints(xfrm?.ext?.['@_cy']) * scaleY,
  };

  // Parse rotation
  let rotation = 0;
  if (xfrm?.['@_rot']) {
    rotation = parseInt(xfrm['@_rot'], 10) / 60000;
  }

  // Parse opacity from alphaModFix
  let opacity = 1;
  const alphaModFix = picNode.blipFill?.blip?.alphaModFix;
  if (alphaModFix?.['@_amt']) {
    // amt is in 1/1000ths of a percent (40000 = 40% = 0.4)
    opacity = parseInt(alphaModFix['@_amt'], 10) / 100000;
  }

  return {
    element: {
      id: uuidv4(),
      type: 'image',
      position,
      size,
      rotation,
      opacity,
      locked: false,
      zIndex,
      src,
      originalSize: { ...size },
    },
    warning: null,
  };
}
