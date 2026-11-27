/**
 * 全書共用的虛擬專案檔案（3 個固定檔案）。
 * 純資料層，供「專案檔案」視窗與各章節腳本引用。
 */

export const VIRTUAL_FILES = [
  {
    name: "app.py",
    lang: "python",
    note: "有 bug 的本體：空清單時 len(nums) 為 0，會拋出 ZeroDivisionError。",
    content: [
      "def get_avg(nums):",
      "    return sum(nums) / len(nums)",
      ""
    ].join("\n")
  },
  {
    name: "test_app.py",
    lang: "python",
    note: "第二個 assert 會觸發例外。",
    content: [
      "from app import get_avg",
      "assert get_avg([80, 90]) == 85",
      "assert get_avg([]) == 0  # Triggers ZeroDivisionError",
      ""
    ].join("\n")
  },
  {
    name: "error.log",
    lang: "log",
    note: "執行測試後噴出的錯誤。",
    content: ["ZeroDivisionError: division by zero at app.py line 2", ""].join("\n")
  }
];

export default VIRTUAL_FILES;
