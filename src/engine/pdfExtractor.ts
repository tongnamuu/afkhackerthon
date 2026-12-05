/// <reference types="vite/client" />
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import pdfWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

import cmapAdobeKorea10 from 'pdfjs-dist/cmaps/Adobe-Korea1-0.bcmap?url';
import cmapAdobeKorea11 from 'pdfjs-dist/cmaps/Adobe-Korea1-1.bcmap?url';
import cmapAdobeKorea12 from 'pdfjs-dist/cmaps/Adobe-Korea1-2.bcmap?url';
import cmapAdobeKorea1UCS2 from 'pdfjs-dist/cmaps/Adobe-Korea1-UCS2.bcmap?url';
import cmapKscEucH from 'pdfjs-dist/cmaps/KSC-EUC-H.bcmap?url';
import cmapKscEucV from 'pdfjs-dist/cmaps/KSC-EUC-V.bcmap?url';
import cmapKscH from 'pdfjs-dist/cmaps/KSC-H.bcmap?url';
import cmapKscJohabH from 'pdfjs-dist/cmaps/KSC-Johab-H.bcmap?url';
import cmapKscJohabV from 'pdfjs-dist/cmaps/KSC-Johab-V.bcmap?url';
import cmapKscV from 'pdfjs-dist/cmaps/KSC-V.bcmap?url';
import cmapKscmsUhcH from 'pdfjs-dist/cmaps/KSCms-UHC-H.bcmap?url';
import cmapKscmsUhcHwH from 'pdfjs-dist/cmaps/KSCms-UHC-HW-H.bcmap?url';
import cmapKscmsUhcHwV from 'pdfjs-dist/cmaps/KSCms-UHC-HW-V.bcmap?url';
import cmapKscmsUhcV from 'pdfjs-dist/cmaps/KSCms-UHC-V.bcmap?url';
import cmapKscpcEucH from 'pdfjs-dist/cmaps/KSCpc-EUC-H.bcmap?url';
import cmapKscpcEucV from 'pdfjs-dist/cmaps/KSCpc-EUC-V.bcmap?url';
import cmapUniKsUcs2H from 'pdfjs-dist/cmaps/UniKS-UCS2-H.bcmap?url';
import cmapUniKsUcs2V from 'pdfjs-dist/cmaps/UniKS-UCS2-V.bcmap?url';
import cmapUniKsUtf16H from 'pdfjs-dist/cmaps/UniKS-UTF16-H.bcmap?url';
import cmapUniKsUtf16V from 'pdfjs-dist/cmaps/UniKS-UTF16-V.bcmap?url';
import cmapUniKsUtf32H from 'pdfjs-dist/cmaps/UniKS-UTF32-H.bcmap?url';
import cmapUniKsUtf32V from 'pdfjs-dist/cmaps/UniKS-UTF32-V.bcmap?url';
import cmapUniKsUtf8H from 'pdfjs-dist/cmaps/UniKS-UTF8-H.bcmap?url';
import cmapUniKsUtf8V from 'pdfjs-dist/cmaps/UniKS-UTF8-V.bcmap?url';

export interface PdfPageText {
  pageNumber: number;
  text: string;
}

export interface PdfExtractionResult {
  fileName: string;
  pageCount: number;
  fullText: string;
  pages: PdfPageText[];
}

const MAX_PDF_BYTES = 80 * 1024 * 1024; // 80MB safety limit
const MIN_MEANINGFUL_CHARS = 10;

const KOREAN_CMAP_URLS: Record<string, string> = {
  'Adobe-Korea1-0.bcmap': cmapAdobeKorea10,
  'Adobe-Korea1-1.bcmap': cmapAdobeKorea11,
  'Adobe-Korea1-2.bcmap': cmapAdobeKorea12,
  'Adobe-Korea1-UCS2.bcmap': cmapAdobeKorea1UCS2,
  'KSC-EUC-H.bcmap': cmapKscEucH,
  'KSC-EUC-V.bcmap': cmapKscEucV,
  'KSC-H.bcmap': cmapKscH,
  'KSC-Johab-H.bcmap': cmapKscJohabH,
  'KSC-Johab-V.bcmap': cmapKscJohabV,
  'KSC-V.bcmap': cmapKscV,
  'KSCms-UHC-H.bcmap': cmapKscmsUhcH,
  'KSCms-UHC-HW-H.bcmap': cmapKscmsUhcHwH,
  'KSCms-UHC-HW-V.bcmap': cmapKscmsUhcHwV,
  'KSCms-UHC-V.bcmap': cmapKscmsUhcV,
  'KSCpc-EUC-H.bcmap': cmapKscpcEucH,
  'KSCpc-EUC-V.bcmap': cmapKscpcEucV,
  'UniKS-UCS2-H.bcmap': cmapUniKsUcs2H,
  'UniKS-UCS2-V.bcmap': cmapUniKsUcs2V,
  'UniKS-UTF16-H.bcmap': cmapUniKsUtf16H,
  'UniKS-UTF16-V.bcmap': cmapUniKsUtf16V,
  'UniKS-UTF32-H.bcmap': cmapUniKsUtf32H,
  'UniKS-UTF32-V.bcmap': cmapUniKsUtf32V,
  'UniKS-UTF8-H.bcmap': cmapUniKsUtf8H,
  'UniKS-UTF8-V.bcmap': cmapUniKsUtf8V,
};

const isBrowserRuntime =
  typeof window !== 'undefined' && typeof Worker !== 'undefined';

if (isBrowserRuntime) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
}

class BundledBinaryDataFactory {
  async fetch({
    kind,
    filename,
  }: {
    kind: string;
    filename: string;
  }): Promise<Uint8Array> {
    if (kind === 'cMapUrl') {
      if (isBrowserRuntime) {
        const assetUrl = KOREAN_CMAP_URLS[filename];
        if (!assetUrl) {
          throw new Error(`Bundled CMap not available: ${filename}`);
        }
        const response = await fetch(assetUrl);
        if (!response.ok) {
          throw new Error(`CMap asset load failed (${response.status}): ${filename}`);
        }
        return new Uint8Array(await response.arrayBuffer());
      }

      const nodeProcess = (
        globalThis as {
          process?: {
            getBuiltinModule?: (id: string) => unknown;
            cwd?: () => string;
          };
        }
      ).process;
      const fsPromises = nodeProcess?.getBuiltinModule?.('fs/promises') as
        | { readFile: (p: string) => Promise<Uint8Array> }
        | undefined;
      const pathModule = nodeProcess?.getBuiltinModule?.('path') as
        | { resolve: (...parts: string[]) => string }
        | undefined;

      if (fsPromises && pathModule && nodeProcess?.cwd) {
        const cmapPath = pathModule.resolve(
          nodeProcess.cwd(),
          'node_modules/pdfjs-dist/cmaps',
          filename
        );
        const bytes = await fsPromises.readFile(cmapPath);
        return new Uint8Array(bytes);
      }
    }

    throw new Error(`Bundled asset unavailable (${kind}): ${filename}`);
  }
}

interface PdfTextRun {
  str: string;
  hasEOL?: boolean;
  width?: number;
  height?: number;
  transform?: number[];
}

function isPdfTextRun(item: unknown): item is PdfTextRun {
  return (
    typeof item === 'object' &&
    item !== null &&
    'str' in item &&
    typeof (item as { str: unknown }).str === 'string'
  );
}

function hasPdfHeader(bytes: Uint8Array): boolean {
  const limit = Math.min(bytes.length, 1024);
  for (let i = 0; i <= limit - 5; i += 1) {
    if (
      bytes[i] === 0x25 && // %
      bytes[i + 1] === 0x50 && // P
      bytes[i + 2] === 0x44 && // D
      bytes[i + 3] === 0x46 && // F
      bytes[i + 4] === 0x2d // -
    ) {
      return true;
    }
  }
  return false;
}

function reconstructPageText(items: ReadonlyArray<unknown>): string {
  const lines: string[] = [];
  let currentLine = '';
  let prevY: number | null = null;
  let prevRight: number | null = null;

  const flushLine = () => {
    const normalized = currentLine.replace(/[ \t\u00A0]+/g, ' ').trim();
    if (normalized) {
      lines.push(normalized);
    }
    currentLine = '';
    prevY = null;
    prevRight = null;
  };

  for (const rawItem of items) {
    if (!isPdfTextRun(rawItem)) {
      continue;
    }

    const text = rawItem.str.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
    const transform = rawItem.transform;
    const x = transform && transform.length >= 6 ? transform[4] : 0;
    const y = transform && transform.length >= 6 ? transform[5] : 0;
    const fontHeight =
      Math.abs(
        (transform && transform.length >= 4 ? transform[3] : 0) ||
          rawItem.height ||
          10
      ) || 10;
    const width = typeof rawItem.width === 'number' ? rawItem.width : 0;

    if (prevY !== null && Math.abs(y - prevY) > Math.max(3, fontHeight * 0.45)) {
      flushLine();
    }

    if (text.length > 0) {
      if (currentLine.length > 0 && prevRight !== null) {
        const gap = x - prevRight;
        if (
          !currentLine.endsWith(' ') &&
          !text.startsWith(' ') &&
          (gap > Math.max(1.8, fontHeight * 0.16) || gap < -fontHeight * 0.5)
        ) {
          currentLine += ' ';
        }
      }
      currentLine += text;
      prevY = y;
      prevRight = x + width;
    }

    if (rawItem.hasEOL) {
      flushLine();
    }
  }

  flushLine();
  return lines.join('\n');
}

function mapPdfErrorToKorean(error: unknown): Error {
  const errName =
    error instanceof Error
      ? error.name
      : typeof error === 'object' && error !== null && 'name' in error
        ? String((error as { name: unknown }).name)
        : '';
  const errMessage = error instanceof Error ? error.message : String(error ?? '');

  if (
    errName === 'PasswordException' ||
    /password/i.test(errMessage) ||
    /encrypted/i.test(errMessage)
  ) {
    return new Error(
      '암호(비밀번호)로 보호된 PDF 파일입니다. 암호가 해제된 입주자모집공고 PDF를 업로드하거나 공고문 텍스트를 직접 붙여넣어 주세요.'
    );
  }

  if (
    errName === 'InvalidPDFException' ||
    errName === 'FormatError' ||
    errName === 'MissingPDFException' ||
    /invalid pdf/i.test(errMessage) ||
    /pdf structure/i.test(errMessage)
  ) {
    return new Error(
      '손상되었거나 유효하지 않은 PDF 파일입니다. 정상적인 입주자모집공고 PDF 파일인지 확인해 주세요.'
    );
  }

  if (error instanceof Error && /[가-힣]/.test(error.message)) {
    return error;
  }

  return new Error(
    'PDF 파일을 분석하는 중 오류가 발생했습니다. 다른 공고문 PDF를 선택하거나 공고문 텍스트를 직접 붙여넣어 주세요.'
  );
}

/**
 * ArrayBuffer에서 PDF 텍스트를 페이지별로 추출합니다. (100% 브라우저/로컬 처리, 외부 CDN 미사용)
 */
export async function extractTextFromPdfArrayBuffer(
  buffer: ArrayBuffer,
  fileName: string,
  onProgress?: (currentPage: number, totalPages: number) => void
): Promise<PdfExtractionResult> {
  if (!buffer || buffer.byteLength === 0) {
    throw new Error(
      'PDF 파일이 비어 있습니다. 정상적인 입주자모집공고 PDF 파일을 선택해 주세요.'
    );
  }

  if (buffer.byteLength > MAX_PDF_BYTES) {
    throw new Error(
      'PDF 파일 용량이 너무 큽니다(최대 80MB). 용량을 줄이거나 공고문 핵심 텍스트를 붙여넣어 주세요.'
    );
  }

  // Copy bytes so worker transfer never detaches the caller's ArrayBuffer
  const dataCopy = new Uint8Array(buffer.slice(0));
  if (!hasPdfHeader(dataCopy)) {
    throw new Error(
      '유효한 PDF 형식이 아닙니다. 입주자모집공고 PDF 파일(.pdf)인지 확인해 주세요.'
    );
  }

  const loadingTask = pdfjsLib.getDocument({
    data: dataCopy,
    cMapUrl: 'bundled://cmaps/',
    cMapPacked: true,
    BinaryDataFactory: BundledBinaryDataFactory as unknown as object,
    useWorkerFetch: false,
    disableFontFace: true,
    useSystemFonts: false,
    disableWorkerRendering: true,
    useWasm: false,
    isEvalSupported: false,
    verbosity: pdfjsLib.VerbosityLevel.ERRORS,
  } as Parameters<typeof pdfjsLib.getDocument>[0]);

  let pdfDoc: Awaited<typeof loadingTask.promise> | null = null;
  try {
    pdfDoc = await loadingTask.promise;
    const totalPages = pdfDoc.numPages;

    if (totalPages <= 0) {
      throw new Error('PDF에 읽을 수 있는 페이지가 없습니다.');
    }

    const pages: PdfPageText[] = [];
    for (let pageNumber = 1; pageNumber <= totalPages; pageNumber += 1) {
      const page = await pdfDoc.getPage(pageNumber);
      try {
        const textContent = await page.getTextContent();
        const pageText = reconstructPageText(textContent.items);
        pages.push({ pageNumber, text: pageText });
      } finally {
        page.cleanup();
      }
      onProgress?.(pageNumber, totalPages);
    }

    const fullText = pages
      .map((p) => p.text)
      .filter((t) => t.length > 0)
      .join('\n\n');

    const meaningfulChars = fullText.replace(/\s+/g, '').length;
    if (meaningfulChars < MIN_MEANINGFUL_CHARS) {
      throw new Error(
        'PDF에서 텍스트를 추출할 수 없습니다. 스캔된 이미지 전용 PDF일 수 있으니 텍스트가 포함된 공고문 PDF를 사용하거나 공고문 텍스트를 직접 붙여넣어 주세요.'
      );
    }

    return {
      fileName,
      pageCount: totalPages,
      fullText,
      pages,
    };
  } catch (error) {
    throw mapPdfErrorToKorean(error);
  } finally {
    if (pdfDoc) {
      await pdfDoc.cleanup().catch(() => {});
    }
    await loadingTask.destroy().catch(() => {});
  }
}

/**
 * 사용자가 선택한 File 객체에서 PDF 텍스트를 추출합니다.
 */
export async function extractTextFromPdfFile(
  file: File,
  onProgress?: (currentPage: number, totalPages: number) => void
): Promise<PdfExtractionResult> {
  if (!file) {
    throw new Error('선택된 PDF 파일이 없습니다.');
  }

  if (file.size === 0) {
    throw new Error(
      '선택한 PDF 파일이 비어 있습니다. 정상적인 입주자모집공고 PDF 파일을 선택해 주세요.'
    );
  }

  if (file.size > MAX_PDF_BYTES) {
    throw new Error(
      'PDF 파일 용량이 너무 큽니다(최대 80MB). 용량을 줄이거나 공고문 핵심 텍스트를 붙여넣어 주세요.'
    );
  }

  const buffer = await file.arrayBuffer();
  return extractTextFromPdfArrayBuffer(buffer, file.name, onProgress);
}
