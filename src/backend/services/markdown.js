const fs = require('fs');
const path = require('path');

const INVALID_CHARS = /[/\\:*?"<>|]/;

function parseYAML(yamlString) {
  const metadata = {};
  for (const line of yamlString.split('\n')) {
    const match = line.match(/^(\w+):\s*(.+)$/);
    if (match) {
      metadata[match[1].trim()] = match[2].trim();
    }
  }
  return metadata;
}

function parseSections(body) {
  const sections = {};
  let currentSection = null;
  let currentContent = [];

  for (const line of body.split('\n')) {
    if (line.startsWith('## ')) {
      if (currentSection) {
        sections[currentSection] = currentContent.join('\n').trim();
      }
      currentSection = line.replace('## ', '').trim();
      currentContent = [];
    } else if (currentSection) {
      currentContent.push(line);
    }
  }

  if (currentSection) {
    sections[currentSection] = currentContent.join('\n').trim();
  }

  return {
    preconditions: sections['前提条件'] || '',
    steps: sections['テスト手順'] || '',
    expected: sections['期待される結果'] || '',
  };
}

function parseMarkdownFile(filePath) {
  const filename = path.basename(filePath);
  const content = fs.readFileSync(filePath, 'utf-8');

  const yamlMatch = content.match(/^---\n([\s\S]*?)\n---/);
  if (!yamlMatch) {
    return { error: `${filename}: YAMLフロントマターが見つかりません` };
  }

  const metadata = parseYAML(yamlMatch[1]);

  const missing = [];
  if (!metadata.module) missing.push('module');
  if (!metadata.module_no) missing.push('module_no');
  if (!metadata.title) missing.push('title');
  if (missing.length > 0) {
    return { error: `${filename}: 必須フィールドが不足: ${missing.join(', ')}` };
  }

  const body = content.replace(/^---\n[\s\S]*?\n---\n?/, '');
  const sections = parseSections(body);

  const missingSections = [];
  if (!sections.steps) missingSections.push('テスト手順');
  if (!sections.expected) missingSections.push('期待される結果');
  if (missingSections.length > 0) {
    return { error: `${filename}: 必須セクションが不足: ${missingSections.join(', ')}` };
  }

  const fileMatch = filename.match(/^([^_]+)_(\d+)_/);
  const fileNo = fileMatch ? parseInt(fileMatch[2]) : null;
  let warning = null;
  if (fileNo && fileNo !== parseInt(metadata.module_no)) {
    warning = `${filename}: ファイル名の連番（${String(fileNo).padStart(3, '0')}）と YAMLの module_no（${metadata.module_no}）が一致しません`;
  }

  const priority = body.match(/\*\*優先度\*\*:\s*(高|中|低)/);

  return {
    testCase: {
      filename,
      filePath,
      module: metadata.module,
      module_no: metadata.module_no,
      title: metadata.title,
      priority: priority ? priority[1] : '中',
      preconditions: sections.preconditions,
      steps: sections.steps,
      expected: sections.expected,
    },
    warning,
  };
}

function generateMarkdown(testCase) {
  let md = `---\nmodule: ${testCase.module}\nmodule_no: ${testCase.module_no}\ntitle: ${testCase.title}\n---\n\n`;
  md += `# ${testCase.title}\n\n`;
  md += `**優先度**: ${testCase.priority || '中'}\n\n`;

  if (testCase.preconditions) {
    md += `## 前提条件\n${testCase.preconditions}\n\n`;
  }

  md += `## テスト手順\n${testCase.steps}\n\n`;
  md += `## 期待される結果\n${testCase.expected}\n`;

  return md;
}

function buildFilename(module, moduleNo, title) {
  return `${module}_${String(moduleNo).padStart(3, '0')}_${title}.md`;
}

function validateTitle(title) {
  if (INVALID_CHARS.test(title)) {
    const found = title.match(INVALID_CHARS);
    return `以下の文字は使用できません: 「${found[0]}」`;
  }
  return null;
}

function validateModule(moduleName) {
  if (INVALID_CHARS.test(moduleName)) {
    const found = moduleName.match(INVALID_CHARS);
    return `以下の文字は使用できません: 「${found[0]}」`;
  }
  return null;
}

module.exports = {
  parseMarkdownFile,
  generateMarkdown,
  buildFilename,
  validateTitle,
  validateModule,
};
