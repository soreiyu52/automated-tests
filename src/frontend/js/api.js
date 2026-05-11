class TestCaseAPI {
  constructor(baseURL = '') {
    this.baseURL = baseURL;
  }

  async _fetch(url, options = {}) {
    const res = await fetch(this.baseURL + url, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(data?.error || `HTTP ${res.status}`);
    }
    return data;
  }

  async loadTestCases(dir) {
    return this._fetch(`/api/testcases?dir=${encodeURIComponent(dir)}`);
  }

  async createTestCase(dir, testCase) {
    return this._fetch(`/api/testcases?dir=${encodeURIComponent(dir)}`, {
      method: 'POST',
      body: JSON.stringify(testCase),
    });
  }

  async updateTestCase(dir, filename, testCase) {
    return this._fetch(`/api/testcases/${encodeURIComponent(filename)}?dir=${encodeURIComponent(dir)}`, {
      method: 'PUT',
      body: JSON.stringify(testCase),
    });
  }

  async deleteTestCase(dir, filename) {
    return this._fetch(`/api/testcases/${encodeURIComponent(filename)}?dir=${encodeURIComponent(dir)}`, {
      method: 'DELETE',
    });
  }

  async optimize(dir) {
    return this._fetch(`/api/testcases/optimize?dir=${encodeURIComponent(dir)}`, {
      method: 'POST',
    });
  }

  getExportURL(dir) {
    return `${this.baseURL}/api/testcases/export?dir=${encodeURIComponent(dir)}`;
  }

  async selectFolder() {
    return this._fetch('/api/folders/select');
  }
}
