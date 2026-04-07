import { jsPDF } from 'jspdf';
import type Konva from 'konva';
import type { Presentation } from '@/lib/document/types';

export async function exportToPdf(
  presentation: Presentation,
  stageRef: React.RefObject<Konva.Stage>,
  renderSlide: (slideId: string) => Promise<void>
): Promise<void> {
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'px',
    format: [1920, 1080],
  });

  for (let i = 0; i < presentation.slides.length; i++) {
    const slide = presentation.slides[i];

    // Render slide to stage
    await renderSlide(slide.id);

    // Wait for images to load
    await new Promise((resolve) => setTimeout(resolve, 100));

    // Get stage as image
    const stage = stageRef.current;
    if (!stage) continue;

    const dataUrl = stage.toDataURL({
      pixelRatio: 2,
      mimeType: 'image/jpeg',
      quality: 0.95,
    });

    if (i > 0) {
      pdf.addPage();
    }

    pdf.addImage(dataUrl, 'JPEG', 0, 0, 1920, 1080);
  }

  pdf.save(`${presentation.title}.pdf`);
}
