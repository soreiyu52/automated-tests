const api = new TestCaseAPI();

let currentDir = null;
let testCases = [];
let allModules = [];
let editingFilename = null;

// ===== フォルダ選択 =====
async function selectFolder() {
  try {
    let dir = null;

    if (window.electronAPI) {
      dir = await window.electronAPI.selectFolder();
    } else {
      const result = await api.selectFolder();
      if (!result.canceled) {
        dir = result.path;
      }
    }

    if (dir) {
      currentDir = dir;
      document.getElementById('folderPath').textContent = dir;
      document.getElementById('folderPath').classList.remove('empty');
      await reload();
    }
  } catch (err) {
    showMessage('フォルダ選択に失敗しました: ' + err.message, 'error');
  }
}

// ===== データ読み込み =====
async function reload() {
  if (!currentDir) return;

  try {
    const data = await api.loadTestCases(currentDir);
    testCases = data.testCases;
    allModules = [...new Set(testCases.map(tc => tc.module))];

    updateModuleSelect();
    renderTable();
    updateStats(data.stats);
    displayErrors(data.errors);
    displayWarnings(data.warnings);
  } catch (err) {
    showMessage(err.message, 'error');
  }
}

// ===== テーブル描画 =====
function renderTable() {
  const tbody = document.getElementById('tableBody');
  const tableWrapper = document.getElementById('tableWrapper');
  const listEmpty = document.getElementById('listEmpty');

  tbody.innerHTML = '';

  if (testCases.length === 0) {
    tableWrapper.style.display = 'none';
    listEmpty.style.display = 'flex';
    return;
  }

  tableWrapper.style.display = 'block';
  listEmpty.style.display = 'none';

  testCases.forEach((tc, index) => {
    const row = document.createElement('tr');
    const badgeClass = tc.priority === '高' ? 'high' : tc.priority === '低' ? 'low' : 'medium';
    const precond = escapeHtml(tc.preconditions || '-');
    const steps = escapeHtml(tc.steps.substring(0, 80));
    const expected = escapeHtml(tc.expected.substring(0, 80));

    row.innerHTML = `
      <td>${index + 1}</td>
      <td class="text-truncate" title="${escapeHtml(tc.title)}">${escapeHtml(tc.title)}</td>
      <td><span class="badge badge-${badgeClass}">${tc.priority}</span></td>
      <td class="text-truncate" title="${precond}">${precond}</td>
      <td class="text-truncate" title="${escapeHtml(tc.steps)}">${steps}</td>
      <td class="text-truncate" title="${escapeHtml(tc.expected)}">${expected}</td>
      <td>
        <div class="action-buttons">
          <button onclick="openEditModal('${escapeHtml(tc.filename)}')">編集</button>
          <button class="delete" onclick="confirmDelete('${escapeHtml(tc.filename)}')">削除</button>
        </div>
      </td>
    `;
    tbody.appendChild(row);
  });
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// ===== 統計更新 =====
function updateStats(stats) {
  const container = document.getElementById('statsContainer');
  if (!stats || stats.total === 0) {
    container.style.display = 'none';
    return;
  }
  container.style.display = 'block';
  document.getElementById('totalCases').textContent = stats.total;
  document.getElementById('highPriority').textContent = stats.high;
  document.getElementById('mediumPriority').textContent = stats.medium;
  document.getElementById('lowPriority').textContent = stats.low;
}

// ===== MODULEセレクト =====
function updateModuleSelect() {
  const select = document.getElementById('module');
  while (select.options.length > 1) select.remove(1);
  allModules.forEach(m => {
    const opt = document.createElement('option');
    opt.value = m;
    opt.textContent = m;
    select.appendChild(opt);
  });
}

function toggleNewModule() {
  const input = document.getElementById('newModule');
  const select = document.getElementById('module');
  if (input.style.display === 'none') {
    input.style.display = 'block';
    input.required = true;
    select.style.display = 'none';
    select.required = false;
    input.focus();
  } else {
    input.style.display = 'none';
    input.required = false;
    select.style.display = 'block';
    select.required = true;
    input.value = '';
  }
}

// ===== モーダル =====
function openCreateModal() {
  if (!currentDir) {
    showMessage('先にフォルダを選択してください', 'error');
    return;
  }
  editingFilename = null;
  document.getElementById('modalTitle').textContent = '新規テストケース';
  document.getElementById('caseForm').reset();
  document.getElementById('newModule').style.display = 'none';
  document.getElementById('module').style.display = 'block';
  document.getElementById('module').disabled = false;
  document.getElementById('newModuleBtn').style.display = '';
  document.getElementById('caseModal').classList.add('active');
}

function openEditModal(filename) {
  const tc = testCases.find(t => t.filename === filename);
  if (!tc) return;

  editingFilename = filename;
  document.getElementById('modalTitle').textContent = '編集: ' + tc.title;
  document.getElementById('module').value = tc.module;
  document.getElementById('module').disabled = true;
  document.getElementById('newModule').style.display = 'none';
  document.getElementById('module').style.display = 'block';
  document.getElementById('newModuleBtn').style.display = 'none';
  document.getElementById('priority').value = tc.priority;
  document.getElementById('title').value = tc.title;
  document.getElementById('preconditions').value = tc.preconditions;
  document.getElementById('steps').value = tc.steps;
  document.getElementById('expected').value = tc.expected;
  document.getElementById('caseModal').classList.add('active');
}

function closeModal() {
  document.getElementById('caseModal').classList.remove('active');
  document.getElementById('module').disabled = false;
  document.getElementById('newModuleBtn').style.display = '';
  editingFilename = null;
}

// ===== 保存 =====
async function saveCase(event) {
  event.preventDefault();

  const moduleName = document.getElementById('newModule').style.display !== 'none'
    ? document.getElementById('newModule').value
    : document.getElementById('module').value;

  if (!moduleName) {
    showMessage('MODULEを入力してください', 'error');
    return;
  }

  const data = {
    module: moduleName,
    title: document.getElementById('title').value,
    priority: document.getElementById('priority').value,
    preconditions: document.getElementById('preconditions').value,
    steps: document.getElementById('steps').value,
    expected: document.getElementById('expected').value,
  };

  try {
    if (editingFilename) {
      await api.updateTestCase(currentDir, editingFilename, data);
      showMessage('更新しました', 'success');
    } else {
      await api.createTestCase(currentDir, data);
      showMessage('作成しました', 'success');
    }
    closeModal();
    await reload();
  } catch (err) {
    showMessage(err.message, 'error');
  }
}

// ===== 削除 =====
async function confirmDelete(filename) {
  if (!confirm('このテストケースを削除してもよろしいですか？')) return;

  try {
    await api.deleteTestCase(currentDir, filename);
    showMessage('削除しました', 'success');
    await reload();
  } catch (err) {
    showMessage(err.message, 'error');
  }
}

// ===== 最適化 =====
async function openOptimizeModal() {
  if (!currentDir) {
    showMessage('先にフォルダを選択してください', 'error');
    return;
  }
  document.getElementById('optimizeContent').innerHTML = `
    <p>連番のギャップを検出し、番号を詰め直します。</p>
    <div style="background: #f0f0f0; padding: 15px; border-radius: 6px; margin: 15px 0; font-size: 12px;">
      <strong>⚠️ 注意：</strong> この操作によってファイルがリネームされます。バックアップを取ることをお勧めします。
    </div>
    <div style="display: flex; gap: 10px; justify-content: flex-end; margin-top: 20px; padding-top: 20px; border-top: 1px solid #e0e0e0;">
      <button type="button" class="btn-cancel" onclick="closeOptimizeModal()">キャンセル</button>
      <button type="button" class="btn-save" onclick="executeOptimize()" style="background: #ffc107; color: #333;">実行</button>
    </div>
  `;
  document.getElementById('optimizeModal').classList.add('active');
}

function closeOptimizeModal() {
  document.getElementById('optimizeModal').classList.remove('active');
}

async function executeOptimize() {
  try {
    const result = await api.optimize(currentDir);
    closeOptimizeModal();
    if (result.renamed === 0) {
      showMessage('最適化対象がありません', 'warning');
    } else {
      showMessage(`最適化完了：${result.renamed}個のファイルをリネームしました`, 'success');
    }
    await reload();
  } catch (err) {
    showMessage(err.message, 'error');
  }
}

// ===== Excel出力 =====
function exportToExcel() {
  if (!currentDir || testCases.length === 0) {
    showMessage('出力するテストケースがありません', 'error');
    return;
  }
  window.location.href = api.getExportURL(currentDir);
  showMessage('Excel出力しました', 'success');
}

// ===== エラー・警告表示 =====
function displayErrors(errors) {
  const container = document.getElementById('errorContainer');
  if (!errors || errors.length === 0) {
    container.innerHTML = '';
    return;
  }
  container.innerHTML = `
    <div class="error-list">
      <h4>❌ エラー</h4>
      <ul>${errors.map(e => `<li>${escapeHtml(e)}</li>`).join('')}</ul>
    </div>
  `;
}

function displayWarnings(warnings) {
  const container = document.getElementById('warningContainer');
  if (!warnings || warnings.length === 0) {
    container.innerHTML = '';
    return;
  }
  container.innerHTML = `
    <div class="warning-list">
      <h4>⚠️ 警告</h4>
      <ul>${warnings.map(w => `<li>${escapeHtml(w)}</li>`).join('')}</ul>
    </div>
  `;
}

// ===== メッセージ表示 =====
function showMessage(text, type) {
  const msg = document.createElement('div');
  msg.className = `message ${type}`;
  msg.textContent = text;
  document.body.appendChild(msg);
  setTimeout(() => msg.remove(), 3000);
}

// ===== イベント =====
document.getElementById('caseModal').addEventListener('click', (e) => {
  if (e.target === document.getElementById('caseModal')) closeModal();
});
document.getElementById('optimizeModal').addEventListener('click', (e) => {
  if (e.target === document.getElementById('optimizeModal')) closeOptimizeModal();
});
