import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  enhanceNoticeWithGemini,
  mergeGeminiIntoParsedNotice,
} from '../geminiNoticeClient';
import {
  parseRecruitmentNotice,
  SAMPLE_LH_RENTAL_NOTICE_TEXT,
  SAMPLE_NOTICE_TEXT,
} from '../noticeParser';
import {
  extractTextFromPdfArrayBuffer,
  extractTextFromPdfFile,
} from '../pdfExtractor';
import { decodeFamilyShare, encodeFamilyShare } from '../shareCodec';

interface NodeProcessLike {
  cwd(): string;
  getBuiltinModule(id: 'fs'): { readFileSync(path: string): Uint8Array };
  getBuiltinModule(id: 'path'): { resolve(...segments: string[]): string };
}

function readSamplePdfArrayBuffer(): ArrayBuffer {
  const nodeProcess = (globalThis as { process?: NodeProcessLike }).process;
  if (!nodeProcess) {
    throw new Error('Node test runtime required to read sample PDF');
  }
  const fs = nodeProcess.getBuiltinModule('fs');
  const path = nodeProcess.getBuiltinModule('path');
  const pdfPath = path.resolve(
    nodeProcess.cwd(),
    'public/samples/lh-hanam-pungsan3-2026.pdf'
  );
  const bytes = fs.readFileSync(pdfPath);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

/**
 * Minimal syntactically valid 1-page PDF containing zero text operators (simulates scanned image-only PDF).
 */
function buildBlankTextlessPdf(): ArrayBuffer {
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Contents 4 0 R >>\nendobj\n',
    '4 0 obj\n<< /Length 0 >>\nstream\n\nendstream\nendobj\n',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  const bytes = new TextEncoder().encode(pdf);
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}

describe('입주자모집공고문 텍스트 파서', () => {
  it('예시 공고문에서 공고일·수도권·민영 일반공급·단지명을 정확히 추출한다', () => {
    const parsed = parseRecruitmentNotice(SAMPLE_NOTICE_TEXT);
    expect(parsed.announcementDate).toBe('2026-12-05');
    expect(parsed.region).toBe('metro');
    expect(parsed.supplyType).toBe('private-general');
    expect(parsed.noticeTitle).toContain('래미안 마포');
    expect(parsed.highlights.length).toBeGreaterThan(0);
  });

  it('지방 노부모부양 특별공급 공고문을 정확히 판별한다', () => {
    const parsed = parseRecruitmentNotice(
      '부산 해운대 오션뷰 아파트\n모집공고일: 2026.11.28\n노부모부양 특별공급 안내'
    );
    expect(parsed.announcementDate).toBe('2026-11-28');
    expect(parsed.region).toBe('non-metro');
    expect(parsed.supplyType).toBe('elderly-parent-special');
  });

  it('LH 국민임대 텍스트 샘플에서 핵심 메타·소득표·자산한도·일정·함정을 추출한다', () => {
    const parsed = parseRecruitmentNotice(SAMPLE_LH_RENTAL_NOTICE_TEXT);
    expect(parsed.announcementDate).toBe('2026-12-04');
    expect(parsed.region).toBe('metro');
    expect(parsed.supplyType).toBe('public-rental-national');
    expect(parsed.housingManageNo).toBe('2026-000631');
    expect(parsed.complexName).toBe('LH 국민임대 하남풍산3단지');
    expect(parsed.exclusiveAreaSqm).toBe(39.48);
    expect(parsed.totalAssetLimitManwon).toBe(34500);
    expect(parsed.carValueLimitManwon).toBe(4542);
    expect(parsed.incomeLimits).toHaveLength(8);
    expect(parsed.incomeLimits?.[0]).toEqual({
      householdSize: 1,
      limit70: 2669354,
      limit80: 3050690,
      limit90: 3432027,
    });
    expect(parsed.incomeLimits?.[1]).toEqual({
      householdSize: 2,
      limit70: 4106389,
      limit80: 4693016,
      limit90: 5279643,
    });
    expect(parsed.incomeLimits?.[7]).toEqual({
      householdSize: 8,
      limit70: 7745373,
    });
    expect(parsed.schedule?.firstPriorityApply).toContain('2026.12.15.(화)');
    expect(parsed.schedule?.secondPriorityApply).toContain('2026.12.16.(수)');
    expect(parsed.schedule?.docTargetAnnounce).toContain('2026.12.29.');
    expect(parsed.schedule?.winnerAnnounce).toContain('2027.05.07.');
    expect(
      parsed.highlights.some((h) => h.category === 'qualification')
    ).toBe(true);
    expect(parsed.highlights.some((h) => h.category === 'trap')).toBe(true);
  });

  it('가로형 소득표 및 억/천원 단위 자산 표기도 정확히 파싱한다', () => {
    const altNotice = `시흥장현 국민임대주택 예비입주자 모집공고
입주자모집공고일: 2026-12-10
공급위치: 경기도 시흥시
총자산가액 3억 4,500만원 이하, 자동차가액 45,420천원 이하
구분 1인가구 2인가구 3인가구 4인가구
70% 이하 2,669,354 4,106,389 5,717,900 6,161,541
80% 이하 3,050,690 4,693,016 6,534,743 7,041,761`;

    const parsed = parseRecruitmentNotice(altNotice);
    expect(parsed.supplyType).toBe('public-rental-national');
    expect(parsed.totalAssetLimitManwon).toBe(34500);
    expect(parsed.carValueLimitManwon).toBe(4542);
    expect(parsed.incomeLimits).toHaveLength(4);
    expect(parsed.incomeLimits?.[2]).toEqual({
      householdSize: 3,
      limit70: 5717900,
      limit80: 6534743,
    });
  });
});

describe('실제 LH 국민임대 PDF 추출 및 엔드투엔드 파싱', () => {
  it('public/samples/lh-hanam-pungsan3-2026.pdf에서 한글 텍스트를 추출하고 모든 핵심 항목을 파싱한다', async () => {
    const arrayBuffer = readSamplePdfArrayBuffer();
    const progressLog: Array<[number, number]> = [];

    const extracted = await extractTextFromPdfArrayBuffer(
      arrayBuffer,
      'lh-hanam-pungsan3-2026.pdf',
      (current, total) => progressLog.push([current, total])
    );

    expect(extracted.fileName).toBe('lh-hanam-pungsan3-2026.pdf');
    expect(extracted.pageCount).toBe(5);
    expect(extracted.pages).toHaveLength(5);
    expect(progressLog).toEqual([
      [1, 5],
      [2, 5],
      [3, 5],
      [4, 5],
      [5, 5],
    ]);
    expect(extracted.fullText).toContain('LH 국민임대 하남풍산3단지');
    expect(extracted.fullText).toContain('2026-000631');

    const parsed = parseRecruitmentNotice(extracted.fullText, extracted.pages);
    expect(parsed.sourcePages).toBe(5);
    expect(parsed.noticeTitle).toBe(
      '1)하남시 지역 풍산3단지 국민임대주택 예비입주자 모집'
    );
    expect(parsed.complexName).toBe('LH 국민임대 하남풍산3단지');
    expect(parsed.housingManageNo).toBe('2026-000631');
    expect(parsed.announcementDate).toBe('2026-12-04');
    expect(parsed.region).toBe('metro');
    expect(parsed.supplyType).toBe('public-rental-national');
    expect(parsed.exclusiveAreaSqm).toBe(39.48);
    expect(parsed.totalAssetLimitManwon).toBe(34500);
    expect(parsed.carValueLimitManwon).toBe(4542);

    // 1~8인 소득기준표 검증
    expect(parsed.incomeLimits).toHaveLength(8);
    expect(parsed.incomeLimits?.[0]).toEqual({
      householdSize: 1,
      limit70: 2669354,
      limit80: 3050690,
      limit90: 3432027,
    });
    expect(parsed.incomeLimits?.[1]).toEqual({
      householdSize: 2,
      limit70: 4106389,
      limit80: 4693016,
      limit90: 5279643,
    });
    expect(parsed.incomeLimits?.[2]?.limit70).toBe(5717900);
    expect(parsed.incomeLimits?.[3]?.limit70).toBe(6161541);
    expect(parsed.incomeLimits?.[4]?.limit70).toBe(6528890);
    expect(parsed.incomeLimits?.[5]?.limit70).toBe(6934384);
    expect(parsed.incomeLimits?.[6]?.limit70).toBe(7339879);
    expect(parsed.incomeLimits?.[7]?.limit70).toBe(7745373);

    // 주요 일정 검증
    expect(parsed.schedule?.firstPriorityApply).toBe(
      '2026.12.15.(화) 10:00~16:00'
    );
    expect(parsed.schedule?.secondPriorityApply).toBe(
      '2026.12.16.(수) 10:00~16:00'
    );
    expect(parsed.schedule?.docTargetAnnounce).toContain('2026.12.29.');
    expect(parsed.schedule?.winnerAnnounce).toContain('2027.05.07.');

    // 페이지 번호 포함 핵심 하이라이트 검증
    const trapHighlights = parsed.highlights.filter((h) => h.category === 'trap');
    expect(trapHighlights.length).toBeGreaterThanOrEqual(4);
    expect(trapHighlights.every((h) => typeof h.page === 'number')).toBe(true);

    const art53Highlight = parsed.highlights.find(
      (h) => h.category === 'qualification'
    );
    expect(art53Highlight?.page).toBe(5);
    expect(art53Highlight?.text).toContain('제53조 6호');
    expect(art53Highlight?.text).toContain('제53조 9호');

    const assetHighlight = parsed.highlights.find((h) => h.category === 'asset');
    expect(assetHighlight?.page).toBe(3);
    expect(assetHighlight?.text).toContain('34,500만 원');
    expect(assetHighlight?.text).toContain('4,542만 원');
  });

  it('extractTextFromPdfFile로 File 객체를 정상 추출한다', async () => {
    const arrayBuffer = readSamplePdfArrayBuffer();
    const file = new File([arrayBuffer], 'lh-hanam-pungsan3-2026.pdf', {
      type: 'application/pdf',
    });

    const extracted = await extractTextFromPdfFile(file);
    expect(extracted.pageCount).toBe(5);
    expect(extracted.fullText).toContain('2026-000631');
  });

  it('빈 파일·손상된 PDF·이미지 전용 PDF에 대해 명확한 한글 오류를 반환한다', async () => {
    await expect(
      extractTextFromPdfArrayBuffer(new ArrayBuffer(0), 'empty.pdf')
    ).rejects.toThrow(/비어 있습니다/);

    const fakePdf = new TextEncoder().encode('not a pdf document at all');
    await expect(
      extractTextFromPdfArrayBuffer(
        fakePdf.buffer.slice(fakePdf.byteOffset, fakePdf.byteOffset + fakePdf.byteLength),
        'fake.pdf'
      )
    ).rejects.toThrow(/유효한 PDF 형식이 아닙니다/);

    const brokenPdf = new TextEncoder().encode('%PDF-1.4\ncorrupted garbage bytes');
    await expect(
      extractTextFromPdfArrayBuffer(
        brokenPdf.buffer.slice(
          brokenPdf.byteOffset,
          brokenPdf.byteOffset + brokenPdf.byteLength
        ),
        'broken.pdf'
      )
    ).rejects.toThrow(/손상되었거나|오류가 발생/);

    const blankPdf = buildBlankTextlessPdf();
    await expect(
      extractTextFromPdfArrayBuffer(blankPdf, 'scanned-image-only.pdf')
    ).rejects.toThrow(/텍스트를 추출할 수 없습니다/);
  });
});

describe('가족 교차 확인 링크 코덱', () => {
  it('한글 체크리스트를 URL-safe 토큰으로 인코딩·디코딩한다', () => {
    const payload = {
      noticeTitle: '래미안 마포 더 퍼스트',
      announcementDate: '2026-12-05',
      verifiedScore: 21,
      overclaimGap: 10,
      verdictTitle: '무주택 인정 · 단 가점 +10점 과다 기재 함정 적발!',
      checklist: [
        '주택 소유 부모님이 만 60세 이상인지 확인',
        '부모님 최근 3년 내 계속 90일 초과 해외 체류 여부 확인',
      ],
    };

    const token = encodeFamilyShare(payload);
    expect(token).not.toMatch(/[+/=]/);
    const decoded = decodeFamilyShare(token);
    expect(decoded).toEqual(payload);
  });
});

describe('선택형 Gemini AI 공고문 보강 클라이언트', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('결정론적 baseParsed를 안전망으로 유지하면서 누락 필드와 신규 페이지 하이라이트만 검증·병합한다', () => {
    const baseParsed = parseRecruitmentNotice(
      '경기도 하남시 신규 국민임대 공고문\n입주자모집공고일: 2026.12.04.'
    );
    baseParsed.sourcePages = 12;

    const merged = mergeGeminiIntoParsedNotice(baseParsed, {
      announcementDate: '1999-99-99', // invalid -> ignored, base kept
      region: 'unknown-region', // invalid -> ignored, base kept
      supplyType: 'private-general', // base already detected public-rental-national -> kept
      complexName: 'LH 국민임대 하남미사A1',
      housingManageNo: '2026-000999',
      totalAssetLimitManwon: 34500,
      carValueLimitManwon: 4542,
      schedule: {
        firstPriorityApply: '2026.12.15.(화) 10:00~16:00',
        winnerAnnounce: '2027.05.07.(금)',
      },
      highlights: [
        {
          page: 9,
          category: 'trap',
          text: '서류제출 기한 내 미제출 시 별도 안내 없이 예비입주자 자격 자동 취소',
        },
        {
          page: 999, // exceeds sourcePages -> page omitted but valid highlight kept
          category: 'asset',
          text: '금융자산 조회 시 부채 증빙 서류 미제출 시 총자산 과다 산정 주의',
        },
        {
          page: 2,
          category: 'invalid-cat',
          text: '무효 카테고리는 무시되어야 함',
        },
      ],
    });

    // Deterministic safety net preserved & base object not mutated
    expect(baseParsed.complexName).toBeUndefined();
    expect(merged.announcementDate).toBe('2026-12-04');
    expect(merged.region).toBe('metro');
    expect(merged.supplyType).toBe('public-rental-national');

    // Valid missing fields filled from Gemini
    expect(merged.complexName).toBe('LH 국민임대 하남미사A1');
    expect(merged.housingManageNo).toBe('2026-000999');
    expect(merged.totalAssetLimitManwon).toBe(34500);
    expect(merged.carValueLimitManwon).toBe(4542);
    expect(merged.schedule?.firstPriorityApply).toBe(
      '2026.12.15.(화) 10:00~16:00'
    );
    expect(merged.schedule?.winnerAnnounce).toBe('2027.05.07.(금)');
    expect(
      merged.highlights.some(
        (h) => h.page === 9 && h.text.includes('서류제출 기한')
      )
    ).toBe(true);
    expect(
      merged.highlights.some(
        (h) => h.page === undefined && h.text.includes('금융자산 조회')
      )
    ).toBe(true);
    expect(
      merged.highlights.some((h) => h.text.includes('무효 카테고리'))
    ).toBe(false);
  });

  it('API 키가 비어 있어 서버가 missing_key(200)를 반환하면 baseParsed로 무오류 폴백한다', async () => {
    const baseParsed = parseRecruitmentNotice(SAMPLE_LH_RENTAL_NOTICE_TEXT);
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ aiEnhanced: false, reason: 'missing_key' }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    const res = await enhanceNoticeWithGemini(
      SAMPLE_LH_RENTAL_NOTICE_TEXT,
      [{ pageNumber: 1, text: SAMPLE_LH_RENTAL_NOTICE_TEXT }],
      baseParsed
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(res.aiEnhanced).toBe(false);
    expect(res.parsed).toEqual(baseParsed);
  });

  it('서버가 aiEnhanced: true를 반환하면 병합된 결과와 모델명을 반환한다', async () => {
    const baseParsed = parseRecruitmentNotice(
      '하남풍산 국민임대주택 예비입주자 모집'
    );
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            aiEnhanced: true,
            model: 'gemini-4-hydrogen',
            data: {
              announcementDate: '2026.12.04.',
              housingManageNo: '2026-000631',
              totalAssetLimitManwon: 34500,
              highlights: [
                {
                  page: 4,
                  category: 'trap',
                  text: '최근 1년 이내 LH 국민임대 계약 이력이 있으면 배점 5점 감점',
                },
              ],
            },
          }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }
        )
      )
    );

    const res = await enhanceNoticeWithGemini(
      '하남풍산 국민임대주택 예비입주자 모집',
      [{ pageNumber: 1, text: '하남풍산 국민임대주택 예비입주자 모집' }],
      baseParsed
    );

    expect(res.aiEnhanced).toBe(true);
    expect(res.model).toBe('gemini-4-hydrogen');
    expect(res.parsed.announcementDate).toBe('2026-12-04');
    expect(res.parsed.housingManageNo).toBe('2026-000631');
    expect(res.parsed.totalAssetLimitManwon).toBe(34500);
    expect(
      res.parsed.extractedNotes.some((n) => n.includes('Gemini AI(gemini-4-hydrogen)'))
    ).toBe(true);
  });

  it('네트워크 장애나 HTML 응답에도 예외 없이 baseParsed로 안전하게 폴백한다', async () => {
    const baseParsed = parseRecruitmentNotice(SAMPLE_NOTICE_TEXT);

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const offlineRes = await enhanceNoticeWithGemini(
      SAMPLE_NOTICE_TEXT,
      undefined,
      baseParsed
    );
    expect(offlineRes.aiEnhanced).toBe(false);
    expect(offlineRes.parsed).toEqual(baseParsed);

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response('<!doctype html><html></html>', {
          status: 200,
          headers: { 'Content-Type': 'text/html' },
        })
      )
    );
    const htmlRes = await enhanceNoticeWithGemini(
      SAMPLE_NOTICE_TEXT,
      undefined,
      baseParsed
    );
    expect(htmlRes.aiEnhanced).toBe(false);
    expect(htmlRes.parsed).toEqual(baseParsed);
  });
});
