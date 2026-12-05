import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 4173;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const SAMPLE_PDF_PATH = path.resolve('public/samples/lh-hanam-pungsan3-2026.pdf');
const SCREENSHOT_DIR = process.env.SCREENSHOT_DIR || path.resolve('.probe-screenshots');

fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Preview server did not become ready at ${url}`);
}

function attachListeners(page, tag, collectors) {
  page.on('console', (msg) => {
    const type = msg.type();
    if (type === 'error') {
      collectors.consoleErrors.push(`[${tag}] ${msg.text()}`);
    } else if (type === 'warning') {
      collectors.consoleWarnings.push(`[${tag}] ${msg.text()}`);
    }
  });
  page.on('pageerror', (err) => {
    collectors.pageErrors.push(`[${tag}] ${err.message}`);
  });
  page.on('response', (res) => {
    if (res.status() >= 400) {
      collectors.httpErrors.push(`[${tag}] HTTP ${res.status()} ${res.url()}`);
    }
  });
  page.on('requestfailed', (req) => {
    const errText = req.failure()?.errorText || 'unknown';
    collectors.requestFailures.push(`[${tag}] FAILED (${errText}) ${req.url()}`);
  });
}

async function auditPage(page, label, auditLog) {
  const metrics = await page.evaluate(() => {
    const interactive = document.querySelectorAll('a, button, [role="button"], input, textarea');
    const selects = document.querySelectorAll('select');
    const editables = document.querySelectorAll('[contenteditable="true"]');
    const inputsMissingPlaceholder = Array.from(document.querySelectorAll('input, textarea'))
      .filter((el) => !el.getAttribute('placeholder')?.trim())
      .map((el) => el.id || el.outerHTML.slice(0, 80));

    const overflowX =
      document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;

    return {
      interactiveCount: interactive.length,
      selectCount: selects.length,
      editableCount: editables.length,
      inputsMissingPlaceholder,
      overflowX,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    };
  });

  auditLog.push({ label, ...metrics });
  console.log(
    `[AUDIT:${label}] interactive=${metrics.interactiveCount}/60, selects=${metrics.selectCount}, editables=${metrics.editableCount}, missingPlaceholder=${metrics.inputsMissingPlaceholder.length}, overflowX=${metrics.overflowX} (${metrics.scrollWidth}/${metrics.clientWidth})`
  );

  if (metrics.interactiveCount > 60) {
    throw new Error(`[${label}] Interactive elements exceed 60 (${metrics.interactiveCount})`);
  }
  if (metrics.selectCount > 0) {
    throw new Error(`[${label}] Found forbidden <select> elements (${metrics.selectCount})`);
  }
  if (metrics.editableCount > 0) {
    throw new Error(`[${label}] Found forbidden contenteditable elements`);
  }
  if (metrics.inputsMissingPlaceholder.length > 0) {
    throw new Error(
      `[${label}] Inputs missing placeholder: ${metrics.inputsMissingPlaceholder.join(', ')}`
    );
  }
  if (metrics.overflowX) {
    throw new Error(
      `[${label}] Horizontal overflow detected (${metrics.scrollWidth} > ${metrics.clientWidth})`
    );
  }
}

async function assertExtractedLhPdfSummary(page, label) {
  await page.getByText('PDF 자동 추출 결과 요약').waitFor({ timeout: 25000 });
  await page.getByText(/lh-hanam-pungsan3-2026\.pdf · \d+페이지 분석 완료/).waitFor({
    timeout: 5000,
  });

  const bodyText = await page.locator('main').innerText();
  const requiredTokens = [
    '2026-12-04',
    '2026-000631',
    '34,500만 원',
    '4,542만 원',
    'LH 국민임대 하남풍산3단지',
  ];
  for (const token of requiredTokens) {
    if (!bodyText.includes(token)) {
      throw new Error(`[${label}] Expected extracted PDF summary token missing: "${token}"`);
    }
  }

  const hasAiBadge = bodyText.includes('Gemini AI 보강 분석 · 최종 판정은 규칙 엔진');
  const hasLocalBadge = bodyText.includes('규칙 엔진 로컬 분석 (키 없이 동작)');
  if (!hasAiBadge && !hasLocalBadge) {
    throw new Error(
      `[${label}] Expected either Gemini AI badge or local rule engine badge in PDF summary`
    );
  }
  console.log(
    `[PDF-MODE:${label}] mode=${hasAiBadge ? 'gemini-ai-enhanced' : 'local-deterministic'}`
  );

  const announcementVal = await page.locator('#announcementDate').inputValue();
  if (announcementVal !== '2026-12-04') {
    throw new Error(
      `[${label}] Expected #announcementDate to be "2026-12-04", got "${announcementVal}"`
    );
  }

  const publicRentalPressed = await page
    .getByRole('button', { name: /공공임대 · 국민임대주택/ })
    .getAttribute('aria-pressed');
  if (publicRentalPressed !== 'true') {
    throw new Error(
      `[${label}] Expected "공공임대 · 국민임대주택" supplyType button to be selected (aria-pressed="true")`
    );
  }
}

async function captureWindowScreenshot(page, filename) {
  await page.evaluate(async () => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
  });
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, filename),
    fullPage: false,
    animations: 'disabled',
  });
}

async function assertFlowAScoreCards(page, label) {
  await page.getByText(/가점 \+10점 과다 기재 함정 적발/).first().waitFor({ timeout: 3000 });
  const mainText = await page.locator('main').innerText();
  if (!mainText.includes('21') || !mainText.includes('31') || !mainText.includes('+10점')) {
    throw new Error(
      `[${label}] Expected Flow A Step 3 to show 21점 vs 31점 and +10점 warning`
    );
  }
}

async function main() {
  if (!fs.existsSync(SAMPLE_PDF_PATH)) {
    throw new Error(`Sample PDF file not found at ${SAMPLE_PDF_PATH}`);
  }

  const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--host', '127.0.0.1'], {
    stdio: 'pipe',
  });

  const collectors = {
    consoleErrors: [],
    consoleWarnings: [],
    pageErrors: [],
    httpErrors: [],
    requestFailures: [],
  };
  const auditLog = [];

  try {
    await waitForServer(BASE_URL);

    // Verify POST /api/analyze-notice returns HTTP 200 on vite preview (0 404s, works both keyless & with key)
    const apiRes = await fetch(`${BASE_URL}/api/analyze-notice`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: '입주자모집공고일 2026-12-04' }),
    });
    if (apiRes.status !== 200) {
      throw new Error(`Expected POST /api/analyze-notice HTTP 200, got ${apiRes.status}`);
    }
    const apiJson = await apiRes.json();
    if (typeof apiJson.aiEnhanced !== 'boolean') {
      throw new Error(
        `Unexpected /api/analyze-notice payload: ${JSON.stringify(apiJson)}`
      );
    }
    console.log(
      `[AUDIT:Preview-API] POST /api/analyze-notice -> HTTP ${apiRes.status} aiEnhanced=${apiJson.aiEnhanced}${apiJson.model ? ` model=${apiJson.model}` : ''}${apiJson.reason ? ` reason=${apiJson.reason}` : ''}`
    );

    const browser = await chromium.launch({
      executablePath: CHROME_PATH,
      headless: true,
    });

    // =========================================================================
    // FLOW A (Desktop 1280x800): Original 민영 일반공급 3-step + What-If + Family Share
    // =========================================================================
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await context.newPage();
      attachListeners(page, 'Desktop-FlowA', collectors);

      await page.goto(BASE_URL, { waitUntil: 'networkidle' });
      await auditPage(page, 'Desktop-FlowA-Step1-Initial', auditLog);

      // Click Preset 1 -> verify loaded
      await page.getByRole('button', { name: /함정 사례 예시로 체험하기/ }).click();
      await page.getByText(/예시 불러오기 완료/).waitFor({ timeout: 3000 });
      await auditPage(page, 'Desktop-FlowA-Step1-PresetLoaded', auditLog);

      // Test collapsible text notice parser fallback
      await page.getByRole('button', { name: '공고문 붙여넣기 열기' }).click();
      await auditPage(page, 'Desktop-FlowA-Step1-NoticeParserOpen', auditLog);
      await page.getByRole('button', { name: '예시 공고문 채우기' }).click();
      await page.getByRole('button', { name: '공고일·지역·유형 자동 추출' }).click();
      await page.getByText(/추출 완료/).waitFor({ timeout: 3000 });

      // Step 2
      await page.getByRole('button', { name: /다음: 숨은 부적격 변수 확인하기/ }).click();
      await page.getByText(/2단계\. 신청자가 가장 자주 놓치는 결격 변수 확인/).waitFor({
        timeout: 3000,
      });
      await auditPage(page, 'Desktop-FlowA-Step2', auditLog);

      // Step 3 (21점 vs 31점, +10점 경고)
      await page.getByRole('button', { name: /최종 가점 및 부적격 판정 보기/ }).click();
      await assertFlowAScoreCards(page, 'Desktop-FlowA-Step3');
      await auditPage(page, 'Desktop-FlowA-Step3', auditLog);

      // What-If simulation -> 노부모부양 특공 -> 부적격 고위험
      await page.getByRole('button', { name: '노부모부양 특공으로 비교하기' }).click();
      await page.getByText(/부적격 고위험/).first().waitFor({ timeout: 3000 });
      await auditPage(page, 'Desktop-FlowA-Step3-Simulated', auditLog);

      // Restore & generate family share link & preview FamilyCheckView
      await page.getByRole('button', { name: '원래 조건 복원' }).click();
      await page.getByRole('button', { name: '가족 확인용 체크 링크 만들기' }).click();
      await page.getByText(/교차 확인 링크가 생성되었습니다/).waitFor({ timeout: 3000 });
      await auditPage(page, 'Desktop-FlowA-Step3-ShareReady', auditLog);

      await page.getByRole('button', { name: '가족이 보는 확인 화면 열기' }).click();
      await page.getByText(/가족·세대원 청약 교차 확인 요청/).waitFor({ timeout: 3000 });
      await auditPage(page, 'Desktop-FlowA-FamilyView', auditLog);

      await context.close();
    }

    // =========================================================================
    // FLOW D (Desktop 1280x800): DateInput Dual-Entry (20110507 -> 2011-05-07 + Native Picker Sync)
    // =========================================================================
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await context.newPage();
      attachListeners(page, 'Desktop-DateInput', collectors);

      await page.goto(BASE_URL, { waitUntil: 'networkidle' });
      await page.getByRole('button', { name: /함정 사례 예시로 체험하기/ }).click();
      await page.getByText(/예시 불러오기 완료/).waitFor({ timeout: 3000 });

      // 1. Type 8 digits "20110507" -> auto-formats to "2011-05-07" + syncs picker + shows Korean date
      const subInput = page.locator('#subscriptionDate');
      const subPicker = page.locator('#subscriptionDate-picker');
      await subInput.click();
      await subInput.fill('');
      await subInput.pressSequentially('20110507');

      const formattedVal = await subInput.inputValue();
      const syncedPickerVal = await subPicker.inputValue();
      if (formattedVal !== '2011-05-07' || syncedPickerVal !== '2011-05-07') {
        throw new Error(
          `[DateInput] Expected 20110507 -> 2011-05-07 (text="${formattedVal}", picker="${syncedPickerVal}")`
        );
      }
      await page.getByText('2011년 5월 7일', { exact: true }).waitFor({ timeout: 3000 });
      await auditPage(page, 'Desktop-DateInput-20110507', auditLog);

      // Capture crisp Step 1 screenshot showing DateInput fields (2011-05-07 + calendar icon + badges)
      await page
        .locator('section', { hasText: '1단계. 공고 기준일 및 기본 정보' })
        .evaluate((el) => el.scrollIntoView({ block: 'start' }));
      await page.evaluate(() => window.scrollBy(0, -16));
      await captureWindowScreenshot(page, 'step1-date-input.png');

      // Verify updated score computes cleanly with 2011-05-07 (15y+ -> 17pt vs 10pt -> verifiedScore=28, naiveScore=38)
      await page.getByRole('button', { name: /다음: 숨은 부적격 변수 확인하기/ }).click();
      await page.getByRole('button', { name: /최종 가점 및 부적격 판정 보기/ }).click();
      await page.getByText(/가점 \+10점 과다 기재 함정 적발/).first().waitFor({ timeout: 3000 });
      const scoreText = await page.locator('main').innerText();
      if (!scoreText.includes('28') || !scoreText.includes('38')) {
        throw new Error(
          '[DateInput] Expected updated 2011-05-07 subscription score (28 / 84점 vs 38 / 84점)'
        );
      }
      console.log('[AUDIT:Desktop-DateInput-Score] 2011-05-07 -> verifiedScore=28/84, naiveScore=38/84 PASS');

      // 2. Return to Step 1 and verify native <input type="date"> picker syncs back to text input
      await page.getByRole('button', { name: '입력 조건 수정하기' }).click();
      await page.getByRole('button', { name: '이전 단계' }).click();
      await subPicker.fill('2015-08-20');
      const textAfterPicker = await subInput.inputValue();
      if (textAfterPicker !== '2015-08-20') {
        throw new Error(
          `[DateInput] Expected picker fill "2015-08-20" to sync #subscriptionDate, got "${textAfterPicker}"`
        );
      }
      await page.getByText('2015년 8월 20일', { exact: true }).waitFor({ timeout: 3000 });
      console.log('[AUDIT:Desktop-DateInput-PickerSync] picker 2015-08-20 -> text 2015-08-20 PASS');

      await context.close();
    }

    // =========================================================================
    // FLOW B (Desktop 1280x800): One-Click Real LH 국민임대 PDF Sample -> Step 2 -> Step 3 -> What-If
    // =========================================================================
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await context.newPage();
      attachListeners(page, 'Desktop-FlowB', collectors);

      await page.goto(BASE_URL, { waitUntil: 'networkidle' });

      // Click one-click real LH PDF sample button
      await page
        .getByRole('button', { name: /실제 LH 국민임대 공고 PDF\(하남풍산3단지\) 분석 체험하기/ })
        .click();
      await assertExtractedLhPdfSummary(page, 'Desktop-FlowB-Step1-PdfParsed');
      await auditPage(page, 'Desktop-FlowB-Step1-PdfParsed', auditLog);

      // Scroll PDF auto-analysis section to top for crisp 1280x800 full-window screenshot
      await page
        .locator('section', { hasText: '입주자모집공고 PDF 자동 분석' })
        .evaluate((el) => el.scrollIntoView({ block: 'start' }));
      await page.evaluate(() => window.scrollBy(0, -16));
      await captureWindowScreenshot(page, 'step1-pdf-parsed.png');

      // Step 2: 국민임대 trap check
      await page.getByRole('button', { name: /다음: 숨은 부적격 변수 확인하기/ }).click();
      await page.getByText(/국민임대 전용 심사/).waitFor({ timeout: 3000 });
      await page.getByText(/주택관리번호 2026-000631/).waitFor({ timeout: 3000 });
      await auditPage(page, 'Desktop-FlowB-Step2-PublicRental', auditLog);

      // Show 국민임대 전용 심사 (income/asset/car/birth-bonus + 60세 예외 context)
      await page
        .locator('div', { hasText: '소득 · 총자산 · 개별 자동차가액 · 통장 전환 · 국민임대 배점 확인' })
        .filter({ has: page.locator('#monthlyHouseholdIncomeManwon') })
        .last()
        .evaluate((el) => el.scrollIntoView({ block: 'start' }));
      await page.evaluate(() => window.scrollBy(0, -16));
      await captureWindowScreenshot(page, 'step2-public-rental-traps.png');

      // Step 3: 국민임대 verdict + PDF schedule/highlights + statutory citations
      await page.getByRole('button', { name: /최종 국민임대 자격·배점 판정 보기/ }).click();
      await page.getByText('국민임대 부적격 고위험', { exact: true }).waitFor({ timeout: 3000 });
      await page.getByText(/부적격 사유 3건 적발/).first().waitFor({ timeout: 3000 });
      await page.getByText(/공고문 PDF 자동 추출 일정 · 페이지 근거 주의사항/).waitFor({
        timeout: 3000,
      });
      await auditPage(page, 'Desktop-FlowB-Step3-PublicRental', auditLog);

      await page.evaluate(() => window.scrollTo(0, 0));
      await captureWindowScreenshot(page, 'step3-public-rental-verdict.png');

      // Also capture law citations & breakdown section cleanly
      await page
        .locator('section', { hasText: '항목별 국민임대 자격·배점 명세 및 근거 조문' })
        .evaluate((el) => el.scrollIntoView({ block: 'start' }));
      await page.evaluate(() => window.scrollBy(0, -16));
      await captureWindowScreenshot(page, 'step3-public-rental-laws.png');

      // What-If 1: 민영 일반공급으로 비교하기
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.getByRole('button', { name: '민영 일반공급으로 비교하기' }).click();
      await page.getByText(/시뮬레이션 적용 중: 공급유형 → 민영주택 일반공급/).waitFor({
        timeout: 3000,
      });
      await page.getByText('무주택 자격 인정', { exact: true }).waitFor({ timeout: 3000 });
      await auditPage(page, 'Desktop-FlowB-Step3-SimPrivate', auditLog);

      await captureWindowScreenshot(page, 'step3-whatif-private-compare.png');

      // Restore & What-If 2: 출산자녀 1명 가산(+10%) 적용 시 비교
      await page.getByRole('button', { name: '원래 조건 복원' }).click();
      await page.getByText('국민임대 부적격 고위험', { exact: true }).waitFor({ timeout: 3000 });
      await page.getByRole('button', { name: '출산자녀 1명 가산(+10%) 적용 시 비교' }).click();
      await page.getByText(/부적격 사유 2건 적발/).first().waitFor({ timeout: 3000 });
      await auditPage(page, 'Desktop-FlowB-Step3-SimBirthBonus', auditLog);

      await context.close();
    }

    // =========================================================================
    // FLOW C (Desktop 1280x800): Real <input type="file"> PDF Upload via setInputFiles
    // =========================================================================
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await context.newPage();
      attachListeners(page, 'Desktop-FlowC', collectors);

      await page.goto(BASE_URL, { waitUntil: 'networkidle' });
      await page.locator('#pdfNoticeFile').setInputFiles(SAMPLE_PDF_PATH);
      await assertExtractedLhPdfSummary(page, 'Desktop-FlowC-Step1-FileUpload');
      await auditPage(page, 'Desktop-FlowC-Step1-FileUpload', auditLog);

      // Ensure raw uploaded PDF proceeds cleanly through Step 2 and Step 3
      await page.getByRole('button', { name: /다음: 숨은 부적격 변수 확인하기/ }).click();
      await page.getByText(/국민임대 전용 심사/).waitFor({ timeout: 3000 });
      await auditPage(page, 'Desktop-FlowC-Step2-FileUpload', auditLog);

      await page.getByRole('button', { name: /최종 국민임대 자격·배점 판정 보기/ }).click();
      await page.getByText('국민임대 사전 점검 적격', { exact: true }).waitFor({ timeout: 3000 });
      await auditPage(page, 'Desktop-FlowC-Step3-FileUpload', auditLog);

      await context.close();
    }

    // =========================================================================
    // MOBILE FLOW A + FLOW B (390x844): Layout, Overflow, Interactive Count Audits
    // =========================================================================
    {
      const mobileContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const mobilePage = await mobileContext.newPage();
      attachListeners(mobilePage, 'Mobile-FlowA', collectors);

      await mobilePage.goto(BASE_URL, { waitUntil: 'networkidle' });
      await auditPage(mobilePage, 'Mobile-FlowA-Step1-Initial', auditLog);

      await mobilePage.getByRole('button', { name: /함정 사례 예시로 체험하기/ }).click();
      await mobilePage.getByText(/예시 불러오기 완료/).waitFor({ timeout: 3000 });
      await auditPage(mobilePage, 'Mobile-FlowA-Step1-PresetLoaded', auditLog);

      await mobilePage.getByRole('button', { name: /다음: 숨은 부적격 변수 확인하기/ }).click();
      await mobilePage.getByText(/2단계\. 신청자가 가장 자주 놓치는 결격 변수 확인/).waitFor({
        timeout: 3000,
      });
      await auditPage(mobilePage, 'Mobile-FlowA-Step2', auditLog);

      await mobilePage.getByRole('button', { name: /최종 가점 및 부적격 판정 보기/ }).click();
      await assertFlowAScoreCards(mobilePage, 'Mobile-FlowA-Step3');
      await auditPage(mobilePage, 'Mobile-FlowA-Step3', auditLog);

      await mobilePage.getByRole('button', { name: '가족 확인용 체크 링크 만들기' }).click();
      await mobilePage.getByRole('button', { name: '가족이 보는 확인 화면 열기' }).click();
      await mobilePage.getByText(/가족·세대원 청약 교차 확인 요청/).waitFor({ timeout: 3000 });
      await auditPage(mobilePage, 'Mobile-FlowA-FamilyView', auditLog);

      await mobileContext.close();
    }

    {
      const mobileContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const mobilePage = await mobileContext.newPage();
      attachListeners(mobilePage, 'Mobile-FlowB', collectors);

      await mobilePage.goto(BASE_URL, { waitUntil: 'networkidle' });
      await mobilePage
        .getByRole('button', { name: /실제 LH 국민임대 공고 PDF\(하남풍산3단지\) 분석 체험하기/ })
        .click();
      await assertExtractedLhPdfSummary(mobilePage, 'Mobile-FlowB-Step1-PdfParsed');
      await auditPage(mobilePage, 'Mobile-FlowB-Step1-PdfParsed', auditLog);

      await mobilePage.getByRole('button', { name: /다음: 숨은 부적격 변수 확인하기/ }).click();
      await mobilePage.getByText(/국민임대 전용 심사/).waitFor({ timeout: 3000 });
      await auditPage(mobilePage, 'Mobile-FlowB-Step2-PublicRental', auditLog);

      await mobilePage.getByRole('button', { name: /최종 국민임대 자격·배점 판정 보기/ }).click();
      await mobilePage.getByText('국민임대 부적격 고위험', { exact: true }).waitFor({ timeout: 3000 });
      await auditPage(mobilePage, 'Mobile-FlowB-Step3-PublicRental', auditLog);

      await mobilePage.getByRole('button', { name: '민영 일반공급으로 비교하기' }).click();
      await mobilePage.getByText('무주택 자격 인정', { exact: true }).waitFor({ timeout: 3000 });
      await auditPage(mobilePage, 'Mobile-FlowB-Step3-SimPrivate', auditLog);

      await mobileContext.close();
    }

    await browser.close();

    if (collectors.consoleWarnings.length > 0) {
      console.log(`[WARNINGS] (${collectors.consoleWarnings.length}):`, collectors.consoleWarnings);
    }

    if (
      collectors.consoleErrors.length > 0 ||
      collectors.pageErrors.length > 0 ||
      collectors.httpErrors.length > 0 ||
      collectors.requestFailures.length > 0
    ) {
      throw new Error(
        `Runtime/network errors detected! consoleErrors=${JSON.stringify(
          collectors.consoleErrors
        )}, pageErrors=${JSON.stringify(collectors.pageErrors)}, httpErrors=${JSON.stringify(
          collectors.httpErrors
        )}, requestFailures=${JSON.stringify(collectors.requestFailures)}`
      );
    }

    const maxInteractive = Math.max(...auditLog.map((entry) => entry.interactiveCount));
    console.log(
      `\nALL ${auditLog.length} BROWSER PROBE AUDITS (FLOW A + B + C, DESKTOP + MOBILE) PASSED WITH 0 ERRORS! (Peak interactive=${maxInteractive}/60)`
    );
  } finally {
    server.kill('SIGTERM');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
