/**
 * The site's editable content, as the repo ships it.
 *
 * This is the baseline. What someone saves in the admin panel (/admin) is
 * stored separately as an override and merged over this on every request, so
 * a section nobody has edited keeps tracking this file, and "Restore original"
 * in the panel brings back exactly what is written here.
 *
 * To make a new piece of the page editable: add it here, render it in
 * src/main.js (or as a data-c slot in index.html, see slots.js), and describe
 * it in src/admin/schema.js so the panel shows a box for it.
 *
 * Copy and photography from khandelwalbusar.com and mcil.net. Leadership:
 * Board and KMP of Metal Coatings (India) Ltd, portraits from mcil.net.
 */

export const defaultContent = {
  "site": {
    "title": "Khandelwal Busar Group",
    "description": "Khandelwal Busar Group: Khandelwal Busar Industries, Metal Coatings (India) Ltd and KBI Wires & Strips. Sheet metal assemblies, cold rolled steel and galvanised cable input from Faridabad and Alwar since 1981.",
    "email": "info@khandelwalbusar.com",
    "phone": "+91 99999 73404",
    "ctaLabel": "Enquire now",
    "copyright": "Khandelwal Busar Group. All rights reserved."
  },
  "hero": {
    "title": "Precision metal.\nOne family of manufacturers.",
    "lede": "Khandelwal Busar Group brings together three companies that roll, galvanise, press and weld steel for India's automotive, power and telecom industries.",
    "closing": [
      "Family strength.",
      "Industrial scale."
    ],
    "metrics": [
      {
        "value": 0,
        "since": "1981",
        "suffix": "+",
        "label": "Years of manufacturing, since 1981"
      },
      {
        "value": 30,
        "since": "",
        "suffix": "+",
        "label": "OEM customers across India"
      },
      {
        "value": 3,
        "since": "",
        "suffix": "",
        "label": "Group companies in Faridabad and Alwar"
      }
    ]
  },
  "about": {
    "title": "Supplying India's leading manufacturers",
    "body": [
      "Khandelwal Busar Group brings together three manufacturing companies in Faridabad and Alwar. Between them they cold roll steel strip, galvanise tape and wire for cable makers, and press and weld assemblies for India's vehicle makers.",
      "Working with the group is simple. Each company runs its own plant and certifications, and together they give OEMs one dependable source for metal, from coil to finished component."
    ],
    "highlights": [
      "Khandelwal Busar Group",
      "Faridabad",
      "Alwar",
      "OEMs",
      "from coil to finished component"
    ],
    "sinceLabel": "A Family of Manufacturers Since",
    "since": "1981",
    "image": "/media/img/kbi-plant-front.webp",
    "imageAlt": "Khandelwal Busar Industries plant, Sector 59, Faridabad"
  },
  "clients": {
    "titleBold": "30+ OEMs.",
    "title": "One trusted manufacturing group.",
    "logos": [
      {
        "name": "Maruti Suzuki",
        "image": "/media/clients-white/maruti_suzuki_img.png"
      },
      {
        "name": "Volvo Eicher",
        "image": "/media/clients-white/volvo_eicher.png"
      },
      {
        "name": "Kubota",
        "image": "/media/clients-white/kubota_img.png"
      },
      {
        "name": "Havells",
        "image": "/media/clients-white/havells_img.png"
      },
      {
        "name": "Kobelco",
        "image": "/media/clients-white/kobelco_img.png"
      },
      {
        "name": "Talbros",
        "image": "/media/clients-white/talbros.png"
      },
      {
        "name": "Euler Motors",
        "image": "/media/clients-white/eulermotors_img.png"
      },
      {
        "name": "Satyam Auto Components",
        "image": "/media/clients-white/satyam.png"
      },
      {
        "name": "New Holland",
        "image": "/media/clients-white/New_Holland_img.png"
      },
      {
        "name": "Carraro",
        "image": "/media/clients-white/carraro_img.png"
      },
      {
        "name": "Nikko Auto",
        "image": "/media/clients-white/nikko-auto.png"
      },
      {
        "name": "Mahindra Defence",
        "image": "/media/clients-white/Mahindra_Defence_img.png"
      },
      {
        "name": "Cords Cables",
        "image": "/media/clients-white/cords_cables.png"
      },
      {
        "name": "Caparo",
        "image": "/media/clients-white/caparo_img.png"
      },
      {
        "name": "Delton Cables",
        "image": "/media/clients-white/Delton_Cables.png"
      }
    ]
  },
  "companies": {
    "items": [
      {
        "name": "Khandelwal Busar Industries",
        "lockupTop": "Khandelwal Busar",
        "lockupBottom": "Industries",
        "logoOnLight": "/media/img/mark-blue-120.png",
        "logoOnDark": "/media/img/mark-white-240.png",
        "headline": "Sheet metal & fabricated assemblies",
        "meta": "Faridabad, Haryana · Est. 1981",
        "summary": "Sheet-metal and fabricated assemblies (axles, chassis, cabins and pedals) for India's automobile, tractor, construction-equipment and defence OEMs.",
        "figures": [
          {
            "value": "1981",
            "label": "Founded in Faridabad"
          },
          {
            "value": "30+",
            "label": "OEM customers"
          },
          {
            "value": "IATF",
            "label": "16949:2016 certified"
          }
        ],
        "category": "Automotive · Tractor · Defence",
        "image": "/media/img/kbi-shop-floor.webp",
        "imageAlt": "KBI press and fabrication shop floor in Faridabad",
        "url": "https://khandelwalbusar.com",
        "buttonLabel": "Visit website"
      },
      {
        "name": "Metal Coatings (India) Ltd",
        "lockupTop": "Metal Coatings",
        "lockupBottom": "(India) Ltd",
        "logoOnLight": "/media/img/mcil-mark-dark.png",
        "logoOnDark": "/media/img/mcil-mark-white.png",
        "headline": "Cold rolled & HRPO steel strip",
        "meta": "Faridabad, Haryana · Est. 1994 · BSE 531810",
        "summary": "Cold rolled steel strips and coils, and HRPO coils, pickled, rolled and finished on one floor in Faridabad to ±0.01 mm.",
        "figures": [
          {
            "value": "±0.01",
            "label": "mm gauge across the width"
          },
          {
            "value": "30 MT",
            "label": "Maximum coil weight"
          },
          {
            "value": "1994",
            "label": "Listed on the BSE"
          }
        ],
        "category": "Cold Rolled · HRPO · Auto, White Goods & Power",
        "image": "/media/img/mcil-coil-line.webp",
        "imageAlt": "Cold rolled steel coils at the MCIL works",
        "url": "https://www.mcil.net",
        "buttonLabel": "Visit website"
      },
      {
        "name": "KBI Wires & Strips",
        "lockupTop": "KBI Wires",
        "lockupBottom": "& Strips",
        "logoOnLight": "/media/img/mark-blue-120.png",
        "logoOnDark": "/media/img/mark-white-240.png",
        "headline": "Galvanised tape, wire & strip",
        "meta": "Alwar, Rajasthan · Cable input division",
        "summary": "Galvanised steel tape, round wire and strip that armour the underground power and telecom cables of India's leading cable makers.",
        "figures": [
          {
            "value": "3",
            "label": "Lines: tape, wire, strip"
          },
          {
            "value": "2025",
            "label": "New GWS line added"
          },
          {
            "value": "2",
            "label": "Sectors: power & telecom"
          }
        ],
        "category": "Power · Telecom · Cable Armouring",
        "image": "/media/img/alwar-galvanizing.webp",
        "imageAlt": "Galvanising line for steel wire and strip",
        "url": "https://khandelwalbusar.com/products?cat=wires",
        "buttonLabel": "Visit website"
      }
    ]
  },
  "story": {
    "title": "Our story",
    "milestones": [
      {
        "year": "1981",
        "title": "Established",
        "points": [
          "Founded in Faridabad, Haryana as Kochar Agro Industries.",
          "Partnered with Maruti Suzuki India Limited from the start."
        ],
        "tags": [
          "Faridabad",
          "Maruti Suzuki"
        ],
        "art": "maruti"
      },
      {
        "year": "1995",
        "title": "Major milestone",
        "points": [
          "Association with VE Commercial Vehicles (Volvo Eicher) and Escorts Kubota."
        ],
        "tags": [
          "Commercial vehicles",
          "Tractors"
        ],
        "art": "kubota"
      },
      {
        "year": "2005",
        "title": "Family takeover",
        "points": [
          "The Khandelwal family acquired KBI."
        ],
        "tags": [
          "Khandelwal family"
        ],
        "art": "family"
      },
      {
        "year": "2007",
        "title": "CNH Industrial",
        "points": [
          "Partnership with CNH Industrial, a global agricultural and construction equipment leader."
        ],
        "tags": [
          "New Holland",
          "Agri & construction"
        ],
        "art": "tractor"
      },
      {
        "year": "2008",
        "title": "Alwar expansion",
        "points": [
          "New plant in Alwar, Rajasthan for galvanised steel tape and wire."
        ],
        "tags": [
          "Alwar",
          "Cable input"
        ],
        "art": "coil"
      },
      {
        "year": "2022",
        "title": "Bold expansion",
        "points": [
          "Partnership with Kobelco India, a leading excavator maker."
        ],
        "tags": [
          "Construction equipment"
        ],
        "art": "excavator"
      },
      {
        "year": "2023",
        "title": "Defence sector",
        "points": [
          "Partnered with Mahindra Defence Systems."
        ],
        "tags": [
          "Defence"
        ],
        "art": "defence"
      },
      {
        "year": "2024",
        "title": "Future-ready",
        "points": [
          "Entered electric-vehicle components with Euler Motors."
        ],
        "tags": [
          "Electric vehicles"
        ],
        "art": "ev"
      }
    ]
  },
  "leadership": {
    "titleLead": "Meet the",
    "title": "Leadership",
    "people": [
      {
        "name": "Ramesh Chander Khandelwal",
        "role": "Chairman & Whole-time Director",
        "company": "Metal Coatings (India) Ltd",
        "chip": "Promoter · Executive",
        "image": "/media/team/ramesh-chander-khandelwal.webp",
        "qualification": "BE (Mechanical Engineering)",
        "bio": "Mr. Ramesh Chander Khandelwal is the Chairman and Whole-time Director of the Company. Being in the capacity of Chairman, he chairs the Board of Directors and provides strategic guidance to steer the Company's overall growth and governance.\n\nAs Whole-time Director, he closely oversees the manufacturing function and contributes towards key technical aspects of operations. A Mechanical Engineer by qualification, his technical expertise in C.R. manufacturing and galvanising has helped the Company achieve substantial improvement in efficiencies."
      },
      {
        "name": "Pramod Khandelwal",
        "role": "Managing Director",
        "company": "Metal Coatings (India) Ltd",
        "chip": "Promoter · Executive",
        "image": "/media/team/pramod-khandelwal.webp",
        "qualification": "B.Com (Hons.), FCA",
        "bio": "Mr. Pramod Khandelwal is the Managing Director of the Company. A Chartered Accountant by qualification, he has an extensive experience in overseeing the Commercial, Financial and Marketing functions of the Company. As Managing Director, he is responsible for the Company's overall management and strategic direction, steering its day-to-day affairs in line with the Board's vision.\n\nHis rich experience and in-depth knowledge of the auto components and consumer durables markets, coupled with his ability to control and manage all financials, commercial and marketing aspects of the Company have played a pivotal role in the Company's proactive strategic decision-making and its ability to stay ahead of the competition."
      },
      {
        "name": "Rupali Aggarwal",
        "role": "Non-Executive Independent Director",
        "company": "Metal Coatings (India) Ltd",
        "chip": "Independent Director",
        "image": "/media/team/rupali-aggarwal.webp",
        "qualification": "Company Secretary, LLB",
        "bio": "Mrs. Rupali Aggarwal is a Non-Executive Independent Director on the Board of the Company. She is a qualified Company Secretary and Law Graduate with over 15 years of diverse experience across industries such as Agriculture, Real Estate, Automotive, and Sugar Manufacturing.\n\nRenowned for her innovative thinking, she brings to the Board her expertise in corporate advisory, including company law, SEBI regulations, secretarial compliance, and Capital Markets. Her ability to effectively bridge theory and practice adds significant value to the Board's deliberations and strengthens the Company's governance framework."
      },
      {
        "name": "Sachin Khurana",
        "role": "Non-Executive Independent Director",
        "company": "Metal Coatings (India) Ltd",
        "chip": "Independent Director",
        "image": "/media/team/sachin-khurana.webp",
        "qualification": "Company Secretary, Masters in Commerce & Law Graduate",
        "bio": "Mr. Sachin Khurana is a Non-Executive Independent Director on the Board of the Company. As an Independent Director, he provides independent oversight of the Board's functioning, holding management accountable to sound standards of corporate governance, compliance and ethical business conduct.\n\nHe also brings sound command over compliance management services including Company Law, statutory reporting, secretarial audits, labour laws and other statutory requirements — expertise that adds significant strength to the Board's governance oversight."
      },
      {
        "name": "Aanchal Gupta",
        "role": "Non-Executive Independent Director",
        "company": "Metal Coatings (India) Ltd",
        "chip": "Independent Director",
        "image": "/media/team/aanchal-gupta.webp",
        "qualification": "B.Com, CMA, MBA",
        "bio": "Ms. Aanchal Gupta is a Non-Executive Independent Director on the Board of the Company. She is a seasoned professional with over 16 years of experience in finance, cost analysis, corporate governance, and risk management.\n\nAs an Independent Director, she provides objective oversight of the Company's financial and governance practices, holding management accountable to high standards of transparency, risk management and regulatory compliance. She contributed significantly to business growth, financial management, and regulatory compliance."
      },
      {
        "name": "Ram Awtar Sharma",
        "role": "Chief Financial Officer",
        "company": "Metal Coatings (India) Ltd",
        "chip": "Key Managerial Personnel",
        "image": "/media/team/ram-awtar-sharma.webp",
        "qualification": "ACA (Associate Chartered Accountant)",
        "bio": "Mr. Ram Awtar Sharma is the Chief Financial Officer of the Company. He is a Member of the Institute of Chartered Accountants of India (ICAI), with a varied experience of more than 25 years in finance, accounting and taxation matters.\n\nAs CFO, he is responsible for overseeing compliance across all financial matters of the Company. He is also responsible for the Company's finance and accounts function, including the quarterly financial results published on the Stock Exchanges and accounts published in the Annual Report, besides supporting the Board with financial insights for strategic decision-making."
      },
      {
        "name": "Shimpy Goyal",
        "role": "Company Secretary & Compliance Officer",
        "company": "Metal Coatings (India) Ltd",
        "chip": "Key Managerial Personnel",
        "image": "/media/team/shimpy-goyal.webp",
        "qualification": "Company Secretary",
        "bio": "Ms. Shimpy Goyal is the Company Secretary and Compliance Officer of the Company. She is a qualified Company Secretary with over 8 years of experience in corporate secretarial functions, regulatory filings, and listing compliance.\n\nHer expertise includes handling end-to-end ROC and SEBI compliances, drafting and vetting corporate documents, managing Board and shareholder meetings, ensuring statutory adherence and liaising with regulatory authorities. She has worked extensively on governance frameworks, disclosure requirements, and compliance management systems, contributing to smooth corporate operations and fostering a strong compliance culture within the organisation."
      }
    ]
  }
};

/** The top-level sections, in the order the admin panel lists them. */
export const CONTENT_SECTIONS = Object.keys(defaultContent);

export function isContentSection(name) {
  return Object.prototype.hasOwnProperty.call(defaultContent, name);
}
