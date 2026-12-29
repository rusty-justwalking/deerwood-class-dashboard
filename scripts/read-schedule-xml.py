"""Read local XLSX source cells independently of the app's SheetJS/parser/filter code."""
import json
import sys
import xml.etree.ElementTree as ET
import zipfile

NS = {"x": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
with zipfile.ZipFile(sys.argv[1]) as archive:
    strings = []
    if "xl/sharedStrings.xml" in archive.namelist():
        strings = ["".join(item.itertext()) for item in
                   ET.fromstring(archive.read("xl/sharedStrings.xml")).findall("x:si", NS)]
    sheet = ET.fromstring(archive.read("xl/worksheets/sheet1.xml"))
    records = []
    headers = None
    for row in sheet.findall("x:sheetData/x:row", NS):
        cells = {}
        for cell in row.findall("x:c", NS):
            column = "".join(char for char in cell.attrib["r"] if char.isalpha())
            value_node = cell.find("x:v", NS)
            value = value_node.text if value_node is not None else ""
            if cell.attrib.get("t") == "s":
                value = strings[int(value)]
            elif cell.attrib.get("t") == "inlineStr":
                value = "".join(cell.find("x:is", NS).itertext())
            cells[column] = value
        if headers is None:
            headers = cells
        elif any(cells.values()):
            records.append({"sourceRow": int(row.attrib["r"]),
                            **{headers[column]: value for column, value in cells.items()}})
    print(json.dumps(records))
