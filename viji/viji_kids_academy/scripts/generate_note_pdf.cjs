const fs = require('fs');
const path = require('path');

function escapePdfText(str) {
  return str.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function generatePhonicsPdf() {
  const pagesData = [
    {
      title: "Jolly Phonics",
      subtitle: "9 Different spellings for long sound of \"a\" - with words",
      col1Width: 120,
      col2Width: 330,
      rows: [
        ["a", "Paper, baby, april, table, basic"],
        ["ai", "Faint, pain, train, waist, daily"],
        ["ay", "Day, play, spray, relay, gray"],
        ["ei", "Vein, rein, beige, their, deign"],
        ["ey", "They, obey, hey, survey, whey"],
        ["a_e", "Bake, take, make, shade, space"],
        ["ea", "Break, great, bread, head, thread"],
        ["eigh", "Eight, weight, neighbor, weigh"],
        ["aigh", "Straight, laigh, quaigh"]
      ]
    },
    {
      title: "Jolly Phonics",
      subtitle: "11 Different spellings for long sound of \"i\" - with words",
      col1Width: 140,
      col2Width: 310,
      rows: [
        ["i", "Silent, tiny, pilot, spider, shiny, climb"],
        ["y", "Sky, cry, try, my, dry, reply, shy"],
        ["i_e", "Bike, kite, time, hide, fine, pipe, wipe"],
        ["igh", "Light, might, sight, tight, bright, night"],
        ["ie", "Tie, pie, lie, die, lied, dried, tried, terrified"],
        ["ign", "Sign, align, assign, design, resign"],
        ["y_e", "Type, style, hype, byte, thyme, rhyme"],
        ["i (before -ld / -nd)", "Child, mild, wild, mind, find, kind"],
        ["ye", "Dye, eye, rye, bye"],
        ["uy", "Buy, guy"],
        ["ui", "Guide, guidance"]
      ]
    },
    {
      title: "Jolly Phonics",
      subtitle: "9 Different spellings for long sound of \"o\" - with words",
      col1Width: 150,
      col2Width: 300,
      rows: [
        ["o", "Open, hotel, total, go, so, no"],
        ["oa", "Oats, boat, road, roast, toast, soap, coal"],
        ["ow", "Low, row, grow, blow, snow, window, throw"],
        ["o_e", "Hope, rope, rose, globe, home, note"],
        ["oe", "Toe, foe, doe, aloe, oboe, hoe"],
        ["ough", "Dough, though, thorough, borough"],
        ["ou", "Soul, shoulder, boulder, pouch"],
        ["o (before -ld/-st/-lt)", "Old, hold, told, most, post, host, bolt, molt, colt"],
        ["oo", "Floor, brooch"]
      ]
    },
    {
      title: "Jolly Phonics",
      subtitle: "10 Different spellings for long sound of \"e\" - with words",
      col1Width: 120,
      col2Width: 330,
      rows: [
        ["e", "Begin, equal, decent, even, become, me, she"],
        ["ee", "Tree, sleep, deep, meet, feel, free, green"],
        ["ea", "Sea, teach, peach, team, meat, beach, dream"],
        ["e_e", "Theme, scene, complete, gene, extreme"],
        ["ie", "Field, piece, chief, brief, believe, niece"],
        ["ey", "Key, money, monkey, valley, honey"],
        ["ei", "Protein, ceiling, receive, receipt, seize"],
        ["i", "Taxi, safari, bikini"],
        ["eo", "people"],
        ["y", "Baby, many, happy, lucky, worry, pretty, very, silly"]
      ]
    },
    {
      title: "Jolly Phonics",
      subtitle: "Different spellings for long sound & diphthongs sound - \"u\" with words",
      col1Width: 150,
      col2Width: 300,
      rows: [
        ["u", "Unit, union, music, human, unicorn"],
        ["ue", "Due, fuel, rescue, value, continue"],
        ["u_e", "Cute, tube, cube, mute, use, mule"],
        ["ew", "New, few, stew"],
        ["ue (diphthongs)", "Glue, blue, true, tissue, statue"],
        ["ew (diphthongs)", "Screw, chew, flew"],
        ["ui", "Fruit, suit, juice, cruise, bruise"],
        ["eu", "Europe, feud, eulogy"],
        ["ou (diphthongs)", "Soup, group, wound, troupe"],
        ["u_e (diphthongs)", "Flute, rule, rude, june"],
        ["u (diphthongs)", "Truth, ruby, rumor, student, stupid"]
      ]
    }
  ];

  const objects = [];

  // Pre-allocate object IDs
  // Obj 1: Catalog
  // Obj 2: Pages
  // Obj 3: Font Helvetica
  // Obj 4: Font Helvetica-Bold
  const catalogId = 1;
  const pagesRootId = 2;
  const fontNormId = 3;
  const fontBoldId = 4;

  const contentObjectIds = [];

  // Generate stream commands for each page
  pagesData.forEach((pg, index) => {
    let s = "";

    // Outer double border
    // Page dimensions: 595.28 x 841.89 (A4)
    s += "0.8 w\n";
    s += "45 45 505.28 751.89 re S\n";
    s += "1.5 w\n";
    s += "48 48 499.28 745.89 re S\n";

    // Faint diagonal watermark "Viji's Kids Academy"
    s += "q\n";
    s += "0.88 0.88 0.88 rg\n";
    s += "BT /F2 36 Tf 0.707 0.707 -0.707 0.707 160 300 Tm (Viji's Kids Academy) Tj ET\n";
    s += "Q\n";

    // Title: Jolly Phonics
    s += "0 0 0 rg\n";
    s += "BT\n";
    s += "/F2 18 Tf\n";
    s += "240 740 Td\n";
    s += `(${escapePdfText(pg.title)}) Tj\n`;
    s += "ET\n";

    // Subtitle
    s += "BT\n";
    s += "/F2 13 Tf\n";
    s += "75 705 Td\n";
    s += `(${escapePdfText(pg.subtitle)}) Tj\n`;
    s += "ET\n";

    // Table coordinates
    const tableLeft = 65;
    const tableTop = 675;
    const tableWidth = pg.col1Width + pg.col2Width;
    const rowHeight = Math.min(48, Math.floor(580 / pg.rows.length));
    const tableHeight = rowHeight * pg.rows.length;

    // Draw table border
    s += "1 w\n";
    s += `${tableLeft} ${tableTop - tableHeight} ${tableWidth} ${tableHeight} re S\n`;

    // Vertical column divider
    s += `${tableLeft + pg.col1Width} ${tableTop - tableHeight} m ${tableLeft + pg.col1Width} ${tableTop} l S\n`;

    // Horizontal row dividers and row text
    pg.rows.forEach((row, rIdx) => {
      const yBottom = tableTop - (rIdx + 1) * rowHeight;
      const yCenter = yBottom + rowHeight / 2 - 4;

      if (rIdx < pg.rows.length - 1) {
        s += `${tableLeft} ${yBottom} m ${tableLeft + tableWidth} ${yBottom} l S\n`;
      }

      // Col 1 text (Bold spelling)
      s += "BT\n";
      s += "/F2 12 Tf\n";
      s += `${tableLeft + 20} ${yCenter} Td\n`;
      s += `(${escapePdfText(row[0])}) Tj\n`;
      s += "ET\n";

      // Col 2 text (Words)
      s += "BT\n";
      s += "/F1 11 Tf\n";
      s += `${tableLeft + pg.col1Width + 15} ${yCenter} Td\n`;
      s += `(${escapePdfText(row[1])}) Tj\n`;
      s += "ET\n";
    });

    // Footer page number
    s += "BT\n";
    s += "/F1 9 Tf\n";
    s += "280 30 Td\n";
    s += `(Page ${index + 1} of 5 - Viji's Kids Academy) Tj\n`;
    s += "ET\n";

    contentObjectIds.push(s);
  });

  // Now construct PDF objects array
  // 1: Catalog
  objects.push(`<< /Type /Catalog /Pages ${pagesRootId} 0 R >>`);

  // 2: Pages (will fill kids)
  const dummyPagesObjIndex = objects.length; // 2
  objects.push(""); // placeholder

  // 3: Font F1 (Helvetica)
  objects.push(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>`);

  // 4: Font F2 (Helvetica-Bold)
  objects.push(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>`);

  // Add Page objects and Content stream objects
  const pageIds = [];
  contentObjectIds.forEach((contentStream) => {
    const pageId = objects.length + 1;
    const contentId = objects.length + 2;
    pageIds.push(pageId);

    objects.push(`<< /Type /Page /Parent ${pagesRootId} 0 R /MediaBox [0 0 595.28 841.89] /Contents ${contentId} 0 R /Resources << /Font << /F1 ${fontNormId} 0 R /F2 ${fontBoldId} 0 R >> >> >>`);

    const streamLen = Buffer.byteLength(contentStream, 'utf-8');
    objects.push(`<< /Length ${streamLen} >>\nstream\n${contentStream}\nendstream`);
  });

  // Now fill in Pages object
  const kidsStr = pageIds.map(id => `${id} 0 R`).join(" ");
  objects[dummyPagesObjIndex] = `<< /Type /Pages /Kids [ ${kidsStr} ] /Count ${pageIds.length} >>`;

  // Build the complete PDF string with xref
  let pdf = "%PDF-1.4\n";
  const xref = [];
  xref.push(0); // special 0000000000 65535 f

  let offset = Buffer.byteLength(pdf, 'utf-8');

  objects.forEach((obj, i) => {
    xref.push(offset);
    const objStr = `${i + 1} 0 obj\n${obj}\nendobj\n`;
    pdf += objStr;
    offset = Buffer.byteLength(pdf, 'utf-8');
  });

  const xrefOffset = offset;
  pdf += "xref\n";
  pdf += `0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";

  for (let i = 1; i <= objects.length; i++) {
    const offStr = xref[i].toString().padStart(10, '0');
    pdf += `${offStr} 00000 n \n`;
  }

  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf-8');
}

// Generate and write to both public directory and storage
const pdfBuffer = generatePhonicsPdf();

// 1. Frontend public downloads
const publicDownloadsDir = path.resolve(__dirname, '../public/downloads');
if (!fs.existsSync(publicDownloadsDir)) {
  fs.mkdirSync(publicDownloadsDir, { recursive: true });
}
const outPdfPath = path.join(publicDownloadsDir, 'jolly_phonics_long_vowel_sounds_and_spellings_guide.pdf');
fs.writeFileSync(outPdfPath, pdfBuffer);
console.log('Saved PDF to:', outPdfPath, 'Size:', pdfBuffer.length);

// 2. Also save text notes version for quick text preview
const txtContent = `JOLLY PHONICS - DIFFERENT SPELLINGS FOR LONG VOWEL SOUNDS & DIPHTHONGS
Viji's Kids Academy - Free Study Guide & Notes

========================================================================
1. 9 DIFFERENT SPELLINGS FOR LONG SOUND OF "a" - WITH WORDS
========================================================================
• a     : Paper, baby, april, table, basic
• ai    : Faint, pain, train, waist, daily
• ay    : Day, play, spray, relay, gray
• ei    : Vein, rein, beige, their, deign
• ey    : They, obey, hey, survey, whey
• a_e   : Bake, take, make, shade, space
• ea    : Break, great, bread, head, thread
• eigh  : Eight, weight, neighbor, weigh
• aigh  : Straight, laigh, quaigh

========================================================================
2. 11 DIFFERENT SPELLINGS FOR LONG SOUND OF "i" - WITH WORDS
========================================================================
• i                  : Silent, tiny, pilot, spider, shiny, climb
• y                  : Sky, cry, try, my, dry, reply, shy
• i_e                : Bike, kite, time, hide, fine, pipe, wipe
• igh                : Light, might, sight, tight, bright, night
• ie                 : Tie, pie, lie, die, lied, dried, tried, terrified
• ign                : Sign, align, assign, design, resign
• y_e                : Type, style, hype, byte, thyme, rhyme
• i (before -ld/-nd) : Child, mild, wild, mind, find, kind
• ye                 : Dye, eye, rye, bye
• uy                 : Buy, guy
• ui                 : Guide, guidance

========================================================================
3. 9 DIFFERENT SPELLINGS FOR LONG SOUND OF "o" - WITH WORDS
========================================================================
• o                     : Open, hotel, total, go, so, no
• oa                    : Oats, boat, road, roast, toast, soap, coal
• ow                    : Low, row, grow, blow, snow, window, throw
• o_e                   : Hope, rope, rose, globe, home, note
• oe                    : Toe, foe, doe, aloe, oboe, hoe
• ough                  : Dough, though, thorough, borough
• ou                    : Soul, shoulder, boulder, pouch
• o (before -ld/-st/-lt): Old, hold, told, most, post, host, bolt, molt, colt
• oo                    : Floor, brooch

========================================================================
4. 10 DIFFERENT SPELLINGS FOR LONG SOUND OF "e" - WITH WORDS
========================================================================
• e   : Begin, equal, decent, even, become, me, she
• ee  : Tree, sleep, deep, meet, feel, free, green
• ea  : Sea, teach, peach, team, meat, beach, dream
• e_e : Theme, scene, complete, gene, extreme
• ie  : Field, piece, chief, brief, believe, niece
• ey  : Key, money, monkey, valley, honey
• ei  : Protein, ceiling, receive, receipt, seize
• i   : Taxi, safari, bikini
• eo  : people
• y   : Baby, many, happy, lucky, worry, pretty, very, silly

========================================================================
5. DIFFERENT SPELLINGS FOR LONG SOUND & DIPHTHONGS SOUND - "u" WITH WORDS
========================================================================
• u                : Unit, union, music, human, unicorn
• ue               : Due, fuel, rescue, value, continue
• u_e              : Cute, tube, cube, mute, use, mule
• ew               : New, few, stew
• ue (diphthongs)  : Glue, blue, true, tissue, statue
• ew (diphthongs)  : Screw, chew, flew
• ui               : Fruit, suit, juice, cruise, bruise
• eu               : Europe, feud, eulogy
• ou (diphthongs)  : Soup, group, wound, troupe
• u_e (diphthongs) : Flute, rule, rude, june
• u (diphthongs)   : Truth, ruby, rumor, student, stupid

------------------------------------------------------------------------
© Viji's Kids Academy. All rights reserved. Free educational resource.
`;

fs.writeFileSync(path.join(publicDownloadsDir, 'jolly_phonics_long_vowel_sounds_and_spellings_guide.txt'), txtContent);

// 3. Backend uploads storage directory
const backendStorageDir = path.resolve(__dirname, '../backend/storage/uploads');
if (!fs.existsSync(backendStorageDir)) {
  fs.mkdirSync(backendStorageDir, { recursive: true });
}
fs.writeFileSync(path.join(backendStorageDir, 'jolly_phonics_long_vowel_sounds_and_spellings_guide.pdf'), pdfBuffer);
console.log('Saved PDF to backend storage successfully.');
