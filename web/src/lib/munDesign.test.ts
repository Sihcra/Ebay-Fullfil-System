import { test } from "node:test"
import assert from "node:assert/strict"
import { driveFolderId, itemRow, parseMunTitle, pickDesignFile, type DriveFile } from "./munDesign.ts"

test("parses item number, print size and color from the end of a Mun title", () => {
  assert.deepEqual(parseMunTitle("San Diego Chargers NFL Football Team AFC Champions Unisex T shirt 840196127551-S-ASH"), {
    item_number: "840196127551",
    print: "S",
    color: "ASH",
  })
  assert.deepEqual(parseMunTitle("Knicks crewneck 147722406020-l-S ASH "), { item_number: "147722406020", print: "L", color: "S ASH" })
  assert.equal(parseMunTitle("Logo design for a shop"), null)
})

const folder: DriveFile[] = [
  { id: "big", name: "48x54.png", mimeType: "image/png", width: 4800, height: 5400 },
  { id: "normal", name: "San Diego Chargers NFL Football Team AFC.png", mimeType: "image/png", width: 4200, height: 4800 },
  { id: "psd", name: "San Diego Chargers NFL Football Team AFC.psd", mimeType: "image/x-photoshop" },
]

test("S takes the normal image, L the 4800x5400 one, never the PSD", () => {
  assert.deepEqual(pickDesignFile(folder, "S"), { file: folder[1] })
  assert.deepEqual(pickDesignFile(folder, "L"), { file: folder[0] })
  assert.ok("error" in pickDesignFile([folder[2]], "S"))
  assert.ok("error" in pickDesignFile([folder[1], { ...folder[1], id: "x" }], "S"))
})

test("ITEM row follows the sheet's columns", () => {
  const t = parseMunTitle("x 840196127551-L-ASH")!
  assert.deepEqual(itemRow(t, "LINK"), ["840196127551", "LINK", "", "", "large", "ASH"])
  assert.equal(driveFolderId("https://drive.google.com/drive/folders/1s0-9f9BgGGMNxhsH3aN5cClh-zjy3NrI"), "1s0-9f9BgGGMNxhsH3aN5cClh-zjy3NrI")
})
