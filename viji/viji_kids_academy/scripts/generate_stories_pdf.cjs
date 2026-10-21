const fs = require('fs');
const path = require('path');

function escapePdfText(str) {
  return str.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function generateStoriesPdf() {
  const pages = [
    {
      pageNo: 1,
      header: [
        { text: "Jolly Phonics", size: 18, bold: true, align: "center", y: 740 },
        { text: "Group 1 Sounds ( s, a, t, i, p, n)", size: 14, bold: true, align: "center", y: 712 },
        { text: "Story lines for kids ( 2 to 5 yrs)", size: 13, bold: true, align: "center", y: 686 },
      ],
      sections: [
        {
          title: "The Napping Cat (Story 1)",
          lines: [
            "Pat sat.",
            "Pat is tan.",
            "Pat is in.",
            "Pat sat in a tin.",
            "Pat is in a nap."
          ]
        },
        {
          title: "Story - 2",
          lines: [
            "A pan sat.",
            "A pin is in a pan.",
            "Pip sat at a pan.",
            "Pip tap, tap, taps.",
            "A pin snaps!"
          ]
        },
        {
          title: "Story - 3",
          lines: [
            "Ants sit.",
            "Ants sit in a pen.",
            "Ants sit in a tin.",
            "Nan sat.",
            "Nan is in a nip!"
          ]
        }
      ]
    },
    {
      pageNo: 2,
      header: [],
      sections: [
        {
          title: "Story - 4",
          lines: [
            "It is Tip.",
            "Tip is a pin.",
            "Tip sat in a pit.",
            "Pip pits Tip.",
            "Tip is in a spin!"
          ]
        },
        {
          title: "Story - 5",
          lines: [
            "Is Nan in?",
            "Nan is in a tin.",
            "Is Pat in?",
            "Pat sat in a pit.",
            "Nan and Pat sit."
          ]
        }
      ]
    },
    {
      pageNo: 3,
      header: [
        { text: "Group 2 Sound", size: 16, bold: true, align: "center", y: 740 },
        { text: "(c,k,e,h,r,m,d)", size: 14, bold: true, align: "center", y: 715 },
        { text: "Stories for kids (2 to 5 yrs)", size: 13, bold: true, align: "center", y: 690 },
      ],
      sections: [
        {
          title: "Story 1",
          lines: [
            "A red hen.",
            "The hen had a bed.",
            "The hen met a kid.",
            "The kid had a cake.",
            "He fed the hen."
          ]
        },
        {
          title: "Story 2",
          lines: [
            "Mack is a dog.",
            "Mack had a red car.",
            "Mack ran to the dam.",
            "Mack met a cat.",
            "The cat ran!"
          ]
        },
        {
          title: "Story 3",
          lines: [
            "The cat sat.",
            "The cat had a hat.",
            "The rat met the cat.",
            "The cat is mad!",
            "The rat hid in a hem."
          ]
        }
      ]
    },
    {
      pageNo: 4,
      header: [
        { text: "Group 1&2 sound", size: 16, bold: true, align: "center", y: 740 },
        { text: "(s, a, t, i, p, n, c k, e, h, r, m, d)", size: 13, bold: true, align: "center", y: 715 },
        { text: "Stories for kids (2 to 5 yrs & more)", size: 13, bold: true, align: "center", y: 690 },
      ],
      sections: [
        {
          title: "Story 1: The Red Hen",
          lines: [
            "A red hen.",
            "The hen is in a pan.",
            "A rat is in the pan.",
            "The hen had a nap.",
            "The rat ran."
          ]
        },
        {
          title: "Story 2",
          lines: [
            "Mack is a kid.",
            "Mack had a cat.",
            "The cat sat on a mat.",
            "The cat had a ham.",
            "Mack hid the ham!"
          ]
        },
        {
          title: "Story 3",
          lines: [
            "The cat is in the mud.",
            "Dad is mad.",
            "Dad had a mop.",
            "The cat ran to dad.",
            "Dad and the cat sit."
          ]
        }
      ]
    },
    {
      pageNo: 5,
      header: [],
      sections: [
        {
          title: "Story 4",
          lines: [
            "Can a rat eat?",
            "The rat had a snack.",
            "It is a red jam.",
            "The rat is in a pan.",
            "Snap! The pan is red."
          ]
        },
        {
          title: "Story 5",
          lines: [
            "Kim had a pet.",
            "It is a red duck.",
            "The duck sat on a rock.",
            "Kim met the duck.",
            "The duck had a peck."
          ]
        },
        {
          title: "Story 6",
          lines: [
            "The cat had a red hat.",
            "He sat on a mat and felt sad.",
            "A rat ran fast and hit the hat!",
            "The cat was mad.",
            "He chased the rat into a dark shed."
          ]
        },
        {
          title: "Story 7",
          lines: [
            "Sam had a red desk.",
            "He kept a tin of snacks and a pen on it.",
            "One day, a duck stepped on the desk."
          ]
        }
      ]
    },
    {
      pageNo: 6,
      header: [],
      sections: [
        {
          title: "",
          lines: [
            "“Quack!” said the duck.",
            "Sam and the duck had a snack."
          ]
        },
        {
          title: "Story 8",
          lines: [
            "Dad sat in the hammock under a tree.",
            "He had a map and a cup of mint tea.",
            "He fell into a deep nap.",
            "A hen pecked at his map.",
            "Dad woke up and said, “shhh!”"
          ]
        },
        {
          title: "Story 9",
          lines: [
            "Sam had a secret. He hid a red metal rocket in",
            "the dark shed. The rocket had a crack in the side, so",
            "Sam had to mend it. He used a hammer and a pin to",
            "tap, tap, tap. At last, the rocket was set to spin. Sam",
            "felt a sense of pride as the rocket sat on the mat, red,",
            "and neat."
          ]
        },
        {
          title: "Story 10",
          lines: [
            "A red hen sat on a thick deck. She had a snack of",
            "seeds in a tin. A mean rat ran to the deck to snatch",
            "the snack. The hen had a plan. She hid the tin in the",
            "mud and sat on it. The rat searched and searched, but",
            "he did not find the seeds. The hen ate her snack in the",
            "rain and felt smart."
          ]
        }
      ]
    },
    {
      pageNo: 7,
      header: [
        { text: "Group 3 sound", size: 16, bold: true, align: "center", y: 740 },
        { text: "(g,o,u,l,f,b)", size: 14, bold: true, align: "center", y: 715 },
        { text: "Stories for kids (2 - 5 yrs)", size: 13, bold: true, align: "center", y: 690 },
      ],
      sections: [
        {
          title: "Story 1",
          lines: [
            "A bug.",
            "A big bug.",
            "The bug is off.",
            "Go, bug, go!",
            "Go to the log."
          ]
        },
        {
          title: "Story 2",
          lines: [
            "Bob is a dog.",
            "Bob is in the fog.",
            "Bob fell.",
            "Bob fell on a log.",
            "Off, Bob, off!"
          ]
        },
        {
          title: "Story 3",
          lines: [
            "A gull.",
            "A gull in the fog.",
            "The gull got a bug.",
            "Log to log.",
            "Go, gull, go!"
          ]
        }
      ]
    },
    {
      pageNo: 8,
      header: [],
      sections: [
        {
          title: "Story 4",
          lines: [
            "A big bog. (A bog is like a swamp)",
            "Log in the bog.",
            "Bug on the log.",
            "Full on the log.",
            "Full of fun.",
            "Go, go, go!"
          ]
        }
      ]
    },
    {
      pageNo: 9,
      header: [
        { text: "Group 1,2 & 3 sound", size: 16, bold: true, align: "center", y: 740 },
        { text: "(s, a, t, i, p, n, c k, e, h, r, m, d, g, o, u, l, f, b)", size: 12, bold: true, align: "center", y: 715 },
        { text: "Stories for kids (2 to 5 yrs & more)", size: 13, bold: true, align: "center", y: 690 },
      ],
      sections: [
        {
          title: "Story 1",
          lines: [
            "A big bug.",
            "The bug is fat.",
            "The bug sat on a log.",
            "A cat got the bug.",
            "Go, bug, go!"
          ]
        },
        {
          title: "Story 2",
          lines: [
            "A red hen.",
            "The hen is in the sun.",
            "The hen has a bun.",
            "A dog ran for the bun.",
            "The hen hid in a box."
          ]
        },
        {
          title: "Story 3",
          lines: [
            "Sam and Mack.",
            "Sam had a fishing rod.",
            "Mack had a cup.",
            "A fish is in the cup!",
            "It is a big, red fish."
          ]
        }
      ]
    },
    {
      pageNo: 10,
      header: [],
      sections: [
        {
          title: "Story 4",
          lines: [
            "A little duck was lost in the fog.",
            "It could not see the pond or the grass.",
            "“Help!” called the duck.",
            "A big dog heard the duck and ran into the mist.",
            "The dog had a bell on his neck.",
            "Ring, ring, ring!",
            "The duck heard the bell and followed the sound.",
            "The duck was back at the pond with his mom.",
            "The dog got a big bone as a thank you."
          ]
        },
        {
          title: "Story 6",
          lines: [
            "Ben was the king of the mud.",
            "He had a crown made of sticks and a cape made",
            "of a old sack.",
            "He sat on a throne of rocks near the dam.",
            "He told the ants to march and the bugs to hop.",
            "But then, his mom called, “Ben! It is time for a bath!”",
            "The king had a leave his throne.",
            "He left his stick crown behind and ran home to get clean."
          ]
        }
      ]
    },
    {
      pageNo: 11,
      header: [
        { text: "Group 1, 2, 3 & 4 Sound", size: 16, bold: true, align: "center", y: 740 },
        { text: "(s,a,t,i,p,n,c,k,e,h,r,m,d, g,o,u,l,f,b,ai,j,oa,ie,ee,or)", size: 12, bold: true, align: "center", y: 715 },
        { text: "Stories for kids ( more than 3 yrs)", size: 13, bold: true, align: "center", y: 690 },
      ],
      sections: [
        {
          title: "Story 1",
          lines: [
            "A goat.",
            "A goat on a road.",
            "The goat has a coat.",
            "See the goat go!",
            "Go, goat, go."
          ]
        },
        {
          title: "Story 2",
          lines: [
            "A bee.",
            "A bee is in a tree.",
            "The bee is green.",
            "See the bee sleep.",
            "Keep still, bee."
          ]
        },
        {
          title: "Story 3",
          lines: [
            "Rain, rain.",
            "Rain on a train.",
            "The train is in a rail.",
            "It is a long tail.",
            "Wait, Train, wait!."
          ]
        }
      ]
    },
    {
      pageNo: 12,
      header: [],
      sections: [
        {
          title: "Story 4",
          lines: [
            "A storm.",
            "The storm.",
            "The storm is loud.",
            "I see a fork. ( A fork in the road)",
            "The corn is tall.",
            "Born in the sun."
          ]
        },
        {
          title: "Story 5",
          lines: [
            "A goat in a thick coat sat on the road.",
            "He saw a big storm in the sky.",
            "The rain began to fall on the corn in the field.",
            "The goat had to be quick to find a shed.",
            "He ran past a fork in the path and hid in a deep, green barn.",
            "He felt safe and fell into a sleep."
          ]
        },
        {
          title: "Story 6",
          lines: [
            "Sam built a boat with a big sail. He put the boat",
            "in the pond. The wind was strong and the boat began",
            "to float fast. Suddenly, the rain started to pour. Sam",
            "had to tug the rope to keep the boat near the shore.",
            "He did not want his boat to sink in the deep water."
          ]
        }
      ]
    },
    {
      pageNo: 13,
      header: [
        { text: "Group 1, 2, 3, 4 & 5 Sound", size: 16, bold: true, align: "center", y: 740 },
        { text: "(s,a,t,i,p,n,c,k,e,h,r,m,d,g,o,u,l,f,b, ai,j,oa,ie,ee,or, z,w,ng,v,oo,oo)", size: 11, bold: true, align: "center", y: 715 },
        { text: "Stories for kids ( more than 4 yrs)", size: 13, bold: true, align: "center", y: 690 },
      ],
      sections: [
        {
          title: "Story 1",
          lines: [
            "See the moon.",
            "The moon is big.",
            "Go to the zoo.",
            "See the zebu ( A zebu is a humped cow)",
            "The zoo is good."
          ]
        },
        {
          title: "Story 2",
          lines: [
            "The wind is strong.",
            "Zip! The dog ran.",
            "He fell in the pool.",
            "He is wet.",
            "Vroom, vroom!"
          ]
        },
        {
          title: "Story 3",
          lines: [
            "The king can sing.",
            "Ding, dong, ding.",
            "Long, long song.",
            "The king sat on a stool.",
            "He had a red book."
          ]
        }
      ]
    },
    {
      pageNo: 14,
      header: [],
      sections: [
        {
          title: "Story 4",
          lines: [
            "Look at the van.",
            "The van is green.",
            "It can go fast.",
            "Will it stop?",
            "No, it will zoom!"
          ]
        },
        {
          title: "Story 5",
          lines: [
            "The king sat on a wooden stool in his room.",
            "He has a long green book with a silver ring.",
            "When a began to sing, the book would zoom into the air!",
            "A strong wind blew the pages.",
            "The king saw a zoo with a zebu and a cool pool.",
            "He felt good as he read the song of the stars."
          ]
        },
        {
          title: "Story 6",
          lines: [
            "“Look! Cried Zack. “A rocket is on the lawn!”",
            "He put on his boots and a red vest. He took a root",
            "beer and a bun for a snack. The rocket took off with a",
            "boom. Zack saw the moon look like a big white ball.",
            "He felt the swing of the stars as he flew high. It was a",
            "long way, but Zack was brave kid."
          ]
        }
      ]
    },
    {
      pageNo: 15,
      header: [
        { text: "Group 1 - 6 Sound", size: 16, bold: true, align: "center", y: 740 },
        { text: "(s,a,t,i,p,n,c,k,e,h,r,m,d,g,o,u,l,f,b, ai,j,oa,ie,ee,or,z,w,ng,v,oo,oo,y,x,ch,sh,th)", size: 10, bold: true, align: "center", y: 715 },
        { text: "Stories for kids ( more than 3 yrs)", size: 13, bold: true, align: "center", y: 690 },
      ],
      sections: [
        {
          title: "Story 1",
          lines: [
            "Chip is a rich dog.",
            "Chip sat on a bench.",
            "Chug chug, chug!",
            "The train is on the track.",
            "Chip can chat on the train."
          ]
        },
        {
          title: "Story 2",
          lines: [
            "I see a fish.",
            "The fish is in a dish.",
            "Shhh! The fish is thin.",
            "The fish can swish a fin.",
            "Dash, fish, dash!"
          ]
        },
        {
          title: "Story 3",
          lines: [
            "Beth has a bath.",
            "Thump, thump, thump!",
            "A moth is on the path.",
            "Beth can thank the moth.",
            "The moth is with Beth."
          ]
        }
      ]
    },
    {
      pageNo: 16,
      header: [],
      sections: [
        {
          title: "Story 4",
          lines: [
            "A big ship is on the sea.",
            "She has a pink shell.",
            "The shell is shut.",
            "Shuck the shell!",
            "Look at the shiny pearl."
          ]
        },
        {
          title: "Story 5",
          lines: [
            "A chick sat on a chest.",
            "The chick had lunch.",
            "Munch, munch, munch.",
            "Such a rich snack!",
            "Chirp, chirp, chick."
          ]
        },
        {
          title: "Story 6",
          lines: [
            "Chip the chipmunk sat on a wooden bench.",
            "He had a chest full of nuts to munch for lunch.",
            "Suddenly, he heard a chug-chug sound!",
            "It was a rich man in a chatty red car.",
            "Chip had to check his nuts and clutch them tight.",
            "He did not want to lose such a much-loved snack.",
            "He hid in a ditch and began to chew."
          ]
        }
      ]
    },
    {
      pageNo: 17,
      header: [],
      sections: [
        {
          title: "Story 7",
          lines: [
            "Seth was a thin moth with thick wings.",
            "He sat on a thorny path near the north woods.",
            "He wanted to thank the sun for the warmth.",
            "A thump, thump, thump came from the bushes.",
            "It was a path of falling rocks!",
            "Seth had to be quick and think.",
            "He flew through the thistle to stay safe.",
            "Both his wings were strong and fast."
          ]
        },
        {
          title: "Story 8",
          lines: [
            "The king sat on a throne made a stone.",
            "He wore a chain of gold and a thick shaggy cloak.",
            "He liked to preach about peace and truth.",
            "One day, a child brought him a peach.",
            "The king gave a smile and a speech of thanks.",
            "He shared the sweet fruit with the child on the porch."
          ]
        }
      ]
    },
    {
      pageNo: 18,
      header: [
        { text: "Group 1 - 7 Sound", size: 16, bold: true, align: "center", y: 740 },
        { text: "(s,a,t,i,p,n,c,k,e,h,r,m,d,g,o,u,l,f,b,ai,j,oa,ie,ee,or, z,w,ng,v,oo,oo,y,x,ch,sh,th,qu,ou,oi,ue,er,ar)", size: 9, bold: true, align: "center", y: 715 },
        { text: "Stories for kids ( more than 3 yrs)", size: 13, bold: true, align: "center", y: 690 },
      ],
      sections: [
        {
          title: "Story 1",
          lines: [
            "Quack, quack!",
            "The duck is quick.",
            "The duck is in the yard.",
            "He has a sharp beak.",
            "Go, duck, in the dark!"
          ]
        },
        {
          title: "Story 2",
          lines: [
            "The boy had a coin.",
            "The coin is in the soil.",
            "It is shiny and silver.",
            "He has joy.",
            "Join the boy!"
          ]
        },
        {
          title: "Story 3",
          lines: [
            "The sun is hot.",
            "See the blue cart.",
            "The farmer has a cow.",
            "The cow is near the barn",
            "Her name is star."
          ]
        }
      ]
    },
    {
      pageNo: 19,
      header: [],
      sections: [
        {
          title: "Story 4",
          lines: [
            "A fox had a box.",
            "Six nuts are in the box.",
            "The fox is at the zoo.",
            "Vroom! A van goes by.",
            "The fox will zip away."
          ]
        },
        {
          title: "Story 5",
          lines: [
            "The queen sat on a large bench in the garden.",
            "She had a shiny silver coin that she kept in a pouch.",
            "Suddenly, a loud owl flew down from a tall tree.",
            "It took the coin with its sharp claws! “Oh no! cried the queen.",
            "“That is my lucky coin!” she chased the owl past the farm and the barn.",
            "The owl dropped the coin in the soil, and the Queen was glad to find her treasure."
          ]
        },
        {
          title: "Story 6",
          lines: [
            "The sun was hot in the summer sky. Joy and Mitch went to the",
            "beach to surf. They saw a huge shark fin in the deep blue water.",
            "“it is just a piece of wood!” They laughed and ran into the waves.",
            "They found a star fish and a smooth shell. It was the best day of the year."
          ]
        }
      ]
    }
  ];

  const objects = [];
  const catalogId = 1;
  const pagesRootId = 2;
  const fontNormId = 3;
  const fontBoldId = 4;

  const contentStreams = [];

  pages.forEach((pg) => {
    let s = "";

    // Double borders
    s += "0.8 w\n";
    s += "45 45 505.28 751.89 re S\n";
    s += "1.5 w\n";
    s += "48 48 499.28 745.89 re S\n";

    // Watermark "Viji's Kids Academy"
    s += "q\n";
    s += "0.88 0.88 0.88 rg\n";
    s += "BT /F2 36 Tf 0.707 0.707 -0.707 0.707 160 300 Tm (Viji's Kids Academy) Tj ET\n";
    s += "Q\n";

    // Headers
    s += "0 0 0 rg\n";
    pg.header.forEach((h) => {
      s += "BT\n";
      s += `/F${h.bold ? '2' : '1'} ${h.size} Tf\n`;
      const estWidth = h.text.length * (h.size * 0.52);
      const x = Math.max(65, Math.floor((595.28 - estWidth) / 2));
      s += `${x} ${h.y} Td\n`;
      s += `(${escapePdfText(h.text)}) Tj\n`;
      s += "ET\n";
    });

    // Content sections
    let curY = pg.header.length > 0 ? 645 : 740;
    const leftMargin = 85;

    pg.sections.forEach((sec) => {
      if (sec.title) {
        s += "BT\n";
        s += "/F2 13 Tf\n";
        // Underline title or bold title
        const estTitleWidth = sec.title.length * 7;
        const tx = Math.max(leftMargin, Math.floor((595.28 - estTitleWidth) / 2));
        s += `${tx} ${curY} Td\n`;
        s += `(${escapePdfText(sec.title)}) Tj\n`;
        s += "ET\n";
        // underline
        s += "1 w\n";
        s += `${tx} ${curY - 3} m ${tx + estTitleWidth} ${curY - 3} l S\n`;
        curY -= 28;
      }

      sec.lines.forEach((line) => {
        s += "BT\n";
        s += "/F2 12 Tf\n";
        s += `${leftMargin} ${curY} Td\n`;
        s += `(${escapePdfText(line)}) Tj\n`;
        s += "ET\n";
        curY -= 19;
      });

      curY -= 18; // gap between stories
    });

    // Footer
    s += "BT\n";
    s += "/F1 9 Tf\n";
    s += "250 30 Td\n";
    s += `(Page ${pg.pageNo} of 19 - Viji's Kids Academy) Tj\n`;
    s += "ET\n";

    contentStreams.push(s);
  });

  // Construct PDF structure
  objects.push(`<< /Type /Catalog /Pages ${pagesRootId} 0 R >>`);
  objects.push(""); // pages root placeholder (2)
  objects.push(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>`);
  objects.push(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>`);

  const pageIds = [];
  contentStreams.forEach((contentStream) => {
    const pageId = objects.length + 1;
    const contentId = objects.length + 2;
    pageIds.push(pageId);

    objects.push(`<< /Type /Page /Parent ${pagesRootId} 0 R /MediaBox [0 0 595.28 841.89] /Contents ${contentId} 0 R /Resources << /Font << /F1 ${fontNormId} 0 R /F2 ${fontBoldId} 0 R >> >> >>`);

    const streamLen = Buffer.byteLength(contentStream, 'utf-8');
    objects.push(`<< /Length ${streamLen} >>\nstream\n${contentStream}\nendstream`);
  });

  const kidsStr = pageIds.map(id => `${id} 0 R`).join(" ");
  objects[1] = `<< /Type /Pages /Kids [ ${kidsStr} ] /Count ${pageIds.length} >>`;

  let pdf = "%PDF-1.4\n";
  const xref = [];
  xref.push(0);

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

const pdfBuffer = generateStoriesPdf();

// 1. Frontend public directory
const publicDownloadsDir = path.resolve(__dirname, '../public/downloads');
if (!fs.existsSync(publicDownloadsDir)) {
  fs.mkdirSync(publicDownloadsDir, { recursive: true });
}
const outPdfPath = path.join(publicDownloadsDir, 'jolly_phonics_decodable_stories_groups_1_to_7.pdf');
fs.writeFileSync(outPdfPath, pdfBuffer);
console.log('Saved 19-Page Stories PDF to:', outPdfPath, 'Size:', pdfBuffer.length);

// 2. Backend uploads storage directory
const backendStorageDir = path.resolve(__dirname, '../backend/storage/uploads');
if (!fs.existsSync(backendStorageDir)) {
  fs.mkdirSync(backendStorageDir, { recursive: true });
}
fs.writeFileSync(path.join(backendStorageDir, 'jolly_phonics_decodable_stories_groups_1_to_7.pdf'), pdfBuffer);
console.log('Saved Stories PDF to backend storage successfully.');
