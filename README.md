# 零用錢包

告訴你今天還能花多少，撐到下次領錢。打開網址就能裝到手機（Android、iPhone），沒有網路也能用。

- 帳只存在每個人自己的手機，這裡沒有任何人的記錄。
- 拍收據是手機自己認字：第一次用會下載大約 10 MB，之後不用網路。照片不會傳出去，也不會存起來。
- 改了 `index.html` 之後，裝過的人下次打開會自動更新。
- 改了 `reader-1.mjs` 或 `parse-1.mjs`，要換檔名（例如 `reader-2.mjs`），`index.html`、`sw.js` 裡的名字也一起改。
- 換了圖示或 manifest，要把 `sw.js` 裡的 `lyqb-3` 改成 `lyqb-4`，以此類推。
- manifest 有三份，只差顏色：`manifest`（背景跟手機）、`manifest-l`（白）、`manifest-d`（黑）。改一份，另外兩份也要一起改。
- `ocr1/` 裡的檔案授權寫在 `ocr1/LICENSES.txt`。
