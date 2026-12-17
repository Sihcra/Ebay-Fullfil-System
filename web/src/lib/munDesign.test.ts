import { test } from "node:test"
import assert from "node:assert/strict"
import { driveFolderId, isTwoSided, itemRow, parseMunTitle, pickDesignFile, type DriveFile } from "./munDesign.ts"

test("parses item number, print size and color from the end of a Mun title", () => {
  assert.deepEqual(parseMunTitle("San Diego Chargers NFL Football Team AFC Champions Unisex T shirt 840196127551-S-ASH"), {
    item_number: "840196127551",
    print: "S",
    color: "ASH",
  })
  assert.deepEqual(parseMunTitle("Knicks crewneck 147722406020-l-S ASH "), { item_number: "147722406020", print: "L", color: "S ASH" })
  assert.deepEqual(parseMunTitle("Dolphins Sweatshirt 407399896815-S-s ash"), { item_number: "407399896815", print: "S", color: "s ash" })
  assert.equal(parseMunTitle("Logo design for a shop"), null)
  assert.equal(parseMunTitle("Ugly Christmas Sweatshirt S-6XL"), null)
})

test("older titles: item-color is a normal print, itemL-color a large one", () => {
  assert.deepEqual(parseMunTitle("Metallica Cotton T-shirt S - 5XL 407286814860L-black"), { item_number: "407286814860", print: "L", color: "black" })
  assert.deepEqual(parseMunTitle("Ghost Unisex T-shirt 820195365171-Black"), { item_number: "820195365171", print: "S", color: "Black" })
  assert.deepEqual(parseMunTitle("Taz Ash Sweatshirt 920129623599-S ash"), { item_number: "920129623599", print: "S", color: "S ash" })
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
  assert.deepEqual(itemRow(t, "LINK"), ["840196127551", "LINK", "", "", "large", "ASH", "Mun"])
  assert.equal(driveFolderId("https://drive.google.com/drive/folders/1s0-9f9BgGGMNxhsH3aN5cClh-zjy3NrI"), "1s0-9f9BgGGMNxhsH3aN5cClh-zjy3NrI")
})

test("more than 1 token is a two-sided print", () => {
  assert.equal(isTwoSided(3), true)
  assert.equal(isTwoSided(1), false)
  assert.equal(isTwoSided(0.7), false)
  assert.equal(isTwoSided(null), false)
})
