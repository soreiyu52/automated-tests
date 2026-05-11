const fs = require('fs');
const path = require('path');
const {
  parseMarkdownFile,
  generateMarkdown,
  buildFilename,
  validateTitle,
  validateModule,
} = require('./markdown');

function loadTestCases(dirPath) {
  if (!fs.existsSync(dirPath)) {
    throw new Error(`フォルダが見つかりません: ${dirPath}`);
  }

  const files = fs.readdirSync(dirPath).filter(f => f.endsWith('.md'));
  const testCases = [];
  const errors = [];
  const warnings = [];

  for (const file of files) {
    const filePath = path.join(dirPath, file);
    const result = parseMarkdownFile(filePath);

    if (result.error) {
      errors.push(result.error);
    } else {
      testCases.push(result.testCase);
      if (result.warning) {
        warnings.push(result.warning);
      }
    }
  }

  testCases.sort((a, b) => {
    if (a.module !== b.module) return a.module.localeCompare(b.module);
    return parseInt(a.module_no) - parseInt(b.module_no);
  });

  return { testCases, errors, warnings };
}

function getNextModuleNo(dirPath, moduleName) {
  const files = fs.readdirSync(dirPath).filter(f => f.endsWith('.md'));
  let maxNo = 0;

  for (const file of files) {
    const match = file.match(/^([^_]+)_(\d+)_/);
    if (match && match[1] === moduleName) {
      const no = parseInt(match[2]);
      if (no > maxNo) maxNo = no;
    }
  }

  return maxNo + 1;
}

function createTestCase(dirPath, data) {
  const moduleError = validateModule(data.module);
  if (moduleError) throw new Error(moduleError);

  const titleError = validateTitle(data.title);
  if (titleError) throw new Error(titleError);

  const moduleNo = getNextModuleNo(dirPath, data.module);
  const filename = buildFilename(data.module, moduleNo, data.title);
  const filePath = path.join(dirPath, filename);

  if (fs.existsSync(filePath)) {
    throw new Error(`「${data.module}」モジュール内に「${data.title}」は既に存在します`);
  }

  const existing = fs.readdirSync(dirPath).filter(f => f.endsWith('.md'));
  for (const f of existing) {
    const result = parseMarkdownFile(path.join(dirPath, f));
    if (!result.error && result.testCase.module === data.module && result.testCase.title === data.title) {
      throw new Error(`「${data.module}」モジュール内に「${data.title}」は既に存在します\n既存ファイル: ${f}`);
    }
  }

  const testCase = {
    module: data.module,
    module_no: String(moduleNo).padStart(3, '0'),
    title: data.title,
    priority: data.priority || '中',
    preconditions: data.preconditions || '',
    steps: data.steps,
    expected: data.expected,
  };

  const markdown = generateMarkdown(testCase);
  fs.writeFileSync(filePath, markdown, 'utf-8');

  testCase.filename = filename;
  testCase.filePath = filePath;
  return testCase;
}

function updateTestCase(dirPath, filename, data) {
  const filePath = path.join(dirPath, filename);
  if (!fs.existsSync(filePath)) {
    throw new Error(`ファイルが見つかりません: ${filename}`);
  }

  const current = parseMarkdownFile(filePath);
  if (current.error) throw new Error(current.error);

  if (data.title && data.title !== current.testCase.title) {
    const titleError = validateTitle(data.title);
    if (titleError) throw new Error(titleError);
  }

  const testCase = {
    module: current.testCase.module,
    module_no: current.testCase.module_no,
    title: data.title || current.testCase.title,
    priority: data.priority || current.testCase.priority,
    preconditions: data.preconditions !== undefined ? data.preconditions : current.testCase.preconditions,
    steps: data.steps || current.testCase.steps,
    expected: data.expected || current.testCase.expected,
  };

  const markdown = generateMarkdown(testCase);

  let newFilename = filename;
  if (data.title && data.title !== current.testCase.title) {
    newFilename = buildFilename(testCase.module, parseInt(testCase.module_no), data.title);
    const newFilePath = path.join(dirPath, newFilename);
    if (fs.existsSync(newFilePath) && newFilePath !== filePath) {
      throw new Error(`ファイル名が重複します: ${newFilename}`);
    }
    fs.unlinkSync(filePath);
    fs.writeFileSync(newFilePath, markdown, 'utf-8');
    testCase.filename = newFilename;
    testCase.filePath = newFilePath;
  } else {
    fs.writeFileSync(filePath, markdown, 'utf-8');
    testCase.filename = filename;
    testCase.filePath = filePath;
  }

  return testCase;
}

function deleteTestCase(dirPath, filename) {
  const filePath = path.join(dirPath, filename);
  if (!fs.existsSync(filePath)) {
    throw new Error(`ファイルが見つかりません: ${filename}`);
  }
  fs.unlinkSync(filePath);
}

function optimizeNumbers(dirPath) {
  const { testCases, errors } = loadTestCases(dirPath);
  if (errors.length > 0) {
    throw new Error(`最適化前にエラーを解消してください:\n${errors.join('\n')}`);
  }

  const moduleGroups = {};
  for (const tc of testCases) {
    if (!moduleGroups[tc.module]) moduleGroups[tc.module] = [];
    moduleGroups[tc.module].push(tc);
  }

  const renamePlan = [];

  for (const [moduleName, cases] of Object.entries(moduleGroups)) {
    cases.sort((a, b) => parseInt(a.module_no) - parseInt(b.module_no));
    cases.forEach((tc, index) => {
      const newNo = index + 1;
      if (parseInt(tc.module_no) !== newNo) {
        renamePlan.push({
          oldFilename: tc.filename,
          oldFilePath: tc.filePath,
          newNo,
          module: tc.module,
          title: tc.title,
        });
      }
    });
  }

  if (renamePlan.length === 0) {
    return { renamed: 0, details: [] };
  }

  // 後ろから順番にリネーム（上書き防止）
  const sortedPlan = [...renamePlan].sort((a, b) => b.newNo - a.newNo);
  const details = [];

  for (const plan of sortedPlan) {
    const newModuleNo = String(plan.newNo).padStart(3, '0');
    const newFilename = buildFilename(plan.module, plan.newNo, plan.title);
    const newFilePath = path.join(dirPath, newFilename);

    const content = fs.readFileSync(plan.oldFilePath, 'utf-8');
    const updatedContent = content.replace(
      /^(module_no:\s*)\d+/m,
      `$1${newModuleNo}`
    );

    fs.writeFileSync(newFilePath, updatedContent, 'utf-8');
    if (plan.oldFilePath !== newFilePath) {
      fs.unlinkSync(plan.oldFilePath);
    }

    details.push({
      old: plan.oldFilename,
      new: newFilename,
    });
  }

  return { renamed: details.length, details };
}

function getStats(testCases) {
  return {
    total: testCases.length,
    high: testCases.filter(tc => tc.priority === '高').length,
    medium: testCases.filter(tc => tc.priority === '中').length,
    low: testCases.filter(tc => tc.priority === '低').length,
  };
}

async function exportExcel(testCases) {
  const ExcelJS = require('exceljs');
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('テスト仕様書');

  const priorityColors = {
    '高': { bg: 'FFFFEBEE', font: 'FFC62828' },
    '中': { bg: 'FFFFF3E0', font: 'FFE65100' },
    '低': { bg: 'FFE8F5E9', font: 'FF2E7D32' },
  };

  sheet.columns = [
    { header: 'No.', key: 'no', width: 6 },
    { header: 'テスト項目名', key: 'title', width: 25 },
    { header: '優先度', key: 'priority', width: 10 },
    { header: '前提条件', key: 'preconditions', width: 30 },
    { header: 'テスト手順', key: 'steps', width: 40 },
    { header: '期待される結果', key: 'expected', width: 40 },
  ];

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF667EEA' } };
  headerRow.alignment = { vertical: 'middle', horizontal: 'center' };
  headerRow.height = 24;

  testCases.forEach((tc, i) => {
    const row = sheet.addRow({
      no: i + 1,
      title: tc.title,
      priority: tc.priority,
      preconditions: tc.preconditions,
      steps: tc.steps,
      expected: tc.expected,
    });

    row.alignment = { vertical: 'top', wrapText: true };

    const colors = priorityColors[tc.priority] || priorityColors['中'];
    const priorityCell = row.getCell('priority');
    priorityCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: colors.bg } };
    priorityCell.font = { bold: true, color: { argb: colors.font } };
    priorityCell.alignment = { vertical: 'middle', horizontal: 'center' };
  });

  sheet.eachRow((row) => {
    row.eachCell((cell) => {
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFE0E0E0' } },
        left: { style: 'thin', color: { argb: 'FFE0E0E0' } },
        bottom: { style: 'thin', color: { argb: 'FFE0E0E0' } },
        right: { style: 'thin', color: { argb: 'FFE0E0E0' } },
      };
    });
  });

  return workbook.xlsx.writeBuffer();
}

module.exports = {
  loadTestCases,
  createTestCase,
  updateTestCase,
  deleteTestCase,
  optimizeNumbers,
  getStats,
  exportExcel,
};
