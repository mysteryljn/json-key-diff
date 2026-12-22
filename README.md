# JSON Key Diff

[**Try the live demo**](https://mysteryljn.github.io/json-key-diff/) · [Download offline ZIP](https://github.com/mysteryljn/json-key-diff/releases/latest) · [Report a bug](https://github.com/mysteryljn/json-key-diff/issues/new)

Compare two JSON arrays **by ID**, even if an API returns the same records in a different order. See exactly which nested fields changed and export a machine-readable report. All parsing and comparison happen in your browser. No backend, package installation, analytics or build.

![Example in a desktop browser](docs/preview.png)

## Try it

Download and extract the project, then open **index.html** in a modern browser. Keep the scripts and stylesheet in the same directory. The example compares two service inventories at **/items**, matching on **id**. Two services changed, one was added, one disappeared, and two are unchanged. The cache moved from index 2 to 0 without producing a false edit.

1. Click **Clear**. Paste JSON into both editors, drop files or use **Open file**.
2. Leave **Array path** empty for a root array. For an API response like `{"data":{"items":[{"uuid":"a","n":1}]}}`, enter `/data/items` and set **Match field** to `uuid`.
3. Click **Compare**. Select a status or search by ID, field path or changed value. Hover an ID for its zero-based source indexes. Counts refer to records; one record can produce multiple result lines.
4. **Export JSON** saves the complete report, independent of filters. Input changes invalidate old results. No files or input history are saved by the app.

## Comparison rules

- Only the array at the selected path is compared. Other fields in an API response are ignored. Paths use JSON Pointer syntax: `~0` for `~`, `~1` for `/`. The match field is a literal top-level property of each record, not a path.
- IDs must be unique nonblank strings, numbers or booleans. A number and its string representation are different IDs. Changing an ID removes one record and adds another. Duplicate or missing IDs stop comparison.
- Object key order is immaterial. Arrays **inside** a matched record are compared by position. Missing fields differ from explicit `null`. A type change replaces the whole value. Added and removed records are shown in full.
- Edits use record-relative paths and contain `op` plus `before` and/or `after`. An empty path means the whole record. This is a review report, **not** an executable JSON Patch.
- UTF-8 files up to 2 MiB per side or 2,097,152 pasted UTF-16 code units. Maximum 20,000 selected records, 100,000 parsed values and 60 nesting levels per input. Difference paths are bounded to 4,096 characters each and 8 million combined.
- Standard JavaScript JSON parsing applies: repeated property names retain the last value, decimal precision is finite, and comments or trailing commas are invalid. Unsafe integers and nonfinite numbers are rejected. Quote long IDs and precise decimal values.

## Development

Run `node --test` from the project directory with Node.js 18+. The core also works directly in CommonJS:

```js
const { compare } = require('./core.js');
const r = compare('[{"id":"api","replicas":2}]', '[{"id":"api","replicas":4}]');
console.log(r.records[0].edits);
// [{ path: '/replicas', op: 'replace', before: 2, after: 4 }]
```

Background reading: [matching objects inside arrays](https://github.com/benjamine/jsondiffpatch/blob/master/docs/arrays.md), [community discussion](https://github.com/benjamine/jsondiffpatch/issues/436), [JSON Pointer](https://www.rfc-editor.org/rfc/rfc6901).

## 中文说明

按 ID 比较两组 JSON 对象，忽略记录顺序和对象字段顺序，逐项展示嵌套字段的变化。解压后双击 **index.html**，无需安装依赖、联网或上传数据。内置服务配置示例中，2 条记录修改、1 条新增、1 条删除、2 条不变。缓存服务从索引 2 移到 0，不算修改。

1. 点击 **Clear**，粘贴两份 JSON，或拖入、打开 UTF-8 文件。
2. 根节点是数组时，**Array path** 留空。若数据为 `{"data":{"items":[{"uuid":"a","n":1}]}}`，路径填写 `/data/items`，**Match field** 填写 `uuid`。路径中的 `~` 和 `/` 分别写为 `~0` 和 `~1`。
3. 点击 **Compare**，按状态筛选，或搜索 ID、路径及变化值。鼠标悬停在 ID 上查看前后索引。统计按记录计算，每条记录可以有多项变化。**Export JSON** 导出完整报告，不受筛选影响。

仅比较所选数组。主键必须是每条记录自身的唯一、非空字符串、数字或布尔值。数字和字符串 ID 不等价。主键缺失或重复会报错。记录内部的子数组按位置比较；缺失字段与 `null` 不同。报告中的路径相对单条记录，空路径表示整条记录。报告不能直接作为 JSON Patch 执行。

每侧文件上限 2 MiB，所选数组最多 2 万条记录，输入最多 10 万个值、60 层嵌套。采用 JavaScript 标准 JSON 解析，重名属性保留最后一个，过大整数会报错。长 ID 和高精度小数请使用字符串。开发测试：`node --test`（Node.js 18+）。

## Contributing

Run **node --test** with Node.js 22 or later. To report a problem, include your browser, expected result and a small synthetic input. Please remove any proprietary data before posting. Changes to the core logic should include a regression test.

[MIT license](LICENSE)
