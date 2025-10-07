import pandas as pd

# Global exclusion keywords that apply to all transactions regardless of merchant
GLOBAL_EXCLUSION_KEYWORDS = [
    "Code", "FPI", "FT", "monzo_paid", "FASTER_PAYMENTS_OUT", "PaymentType: WD", "D/D",
    "PaymentType: ZR", "TRANSFER", "BP", "FPO", "PURCHASE DOMESTIC REFUND", "FASTER_PAYMENTS_IN",
    "STO", "uk_business_pot", "uk_retail_pot", "DD", "TFR", "BGC", "PaymentType: CV",
    "EXTERNAL DIRECT DEBIT", "BAC", "CHG TO", "INT TO", "ATM", "FASTER PAYMENTS RECEIPT",
    "faster_payments", "OTT CREDIT", "SO", "payport_faster_payments", "signup_referral",
    "DPC", "PaymentType: D2", "STANDING ORDER DEBIT", "S/O", "FASTER PAYMENT RECEIPT",
    "p2p_payment", "PaymentType: TW", "BANK TRANSFER CREDIT", "BANK TRANSFER DEBIT",
    "DDR", "flex", "PaymentType: D7", "PaymentType: LG", "ATM CASH DEPOSIT", "TOPUP",
    "monzo_flex", "INTEREST_PAYMENT", "spread_the_cost", "FP", "DIVIDEND", "DIRECTOR LOAN",
    "WAGES", "SALARY", "RETURN", "RETURN EXPENSES"
]

# Merchant configuration dictionary
# Key: merchant name (used for CSV prefix)
# Value: dictionary with descriptors, merchant_id, and other metadata

MERCHANT_CONFIG = {
  "Affleck & Brown": {
    "display_name": "Affleck & Brown",
    "merchant_id": "9fee131a-e24d-4302-af05-1e41fe3419ce",
    "venue_type": "bar",
    "on_app_date": "2024-09-05",
    "descriptors_partial": [
      "Affleck And Brown"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Amber's": {
    "display_name": "Amber's",
    "merchant_id": "b078edb0-e534-11ef-b491-d39b750d4d42",
    "venue_type": "bar",
    "on_app_date": "2025-02-07",
    "descriptors_partial": [
      "Ambers Clu"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Another Heart To Feed": {
    "display_name": "Another Heart To Feed",
    "merchant_id": "9393f456-8b07-30f5-896d-37a6ea37e3b7",
    "venue_type": "bar",
    "on_app_date": "2024-09-10",
    "descriptors_partial": [
      "Another Heart to F",
      "the vinnie"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Belzan": {
    "display_name": "Belzan",
    "merchant_id": "ae53963c-f965-37a2-b28a-d823cdffddee",
    "venue_type": "restaurant",
    "on_app_date": "2025-04-01",
    "descriptors_partial": [
      "Belzan",
      "cos hospo"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": [
      "Belzan Pasta Kitchen",
      "BELZAN X BRAWN"
    ]
  },
  "Bold Street Coffee": {
    "display_name": "Bold Street Coffee",
    "merchant_id": "9b5b3754-490c-304a-95cb-ff04bfb49748",
    "venue_type": "cafe",
    "on_app_date": "2024-06-27",
    "descriptors_partial": [
      "BOLD STREET COFFEE",
      "BOLD MANCHESTER TRADIN",
      "BSC PLAZA",
      "BSC CROSS ST",
      "BSC Cross Street",
      "BSC LIVERPOOL",
      "BSC UNI GREEN",
      "BSC PLAZA",
      "BSC KAMPUS"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Bundobust": {
    "display_name": "Bundobust",
    "merchant_id": "1597bb61-c385-3803-b62c-afa61ebbb2b2",
    "venue_type": "restaurant",
    "on_app_date": "2024-07-19",
    "descriptors_partial": [
      "Bundobust"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Bunny Jackson's": {
    "display_name": "Bunny Jackson's",
    "merchant_id": "28a6f593-597b-300e-ba3a-6aaa03bc41df",
    "venue_type": "bar",
    "on_app_date": "2025-02-28",
    "descriptors_partial": [
      "Bunny Jac",
      "BJ'S JUKE"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Bunny's Country Club": {
    "display_name": "Bunny's Country Club",
    "merchant_id": "47839040-f5cd-11ef-b392-4736f85ecbea",
    "venue_type": "bar",
    "on_app_date": "2025-02-28",
    "descriptors_partial": [
      "BJ?S COUNTRY",
      "BJS COUNTRY",
      "BJ'S COUNTRY",
      "BJ S COUN",
      "BJ?S"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Bunny's Karaoke": {
    "display_name": "Bunny's Karaoke",
    "merchant_id": "3a3b460d-cf16-32ca-a7c3-4639067fde54",
    "venue_type": "bar",
    "on_app_date": "2025-02-28",
    "descriptors_partial": [
      "BUNNYS KARAOKE",
      "Bunny S K"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Bunny's Outpost": {
    "display_name": "Bunny's Outpost",
    "merchant_id": "f21ec2fe-0ae1-340d-a0ab-7f21052e7666",
    "venue_type": "bar",
    "on_app_date": "2025-05-19",
    "descriptors_partial": [
      "Bunnys Outpost",
      "Bunny's Outpost",
      "Bunny's Outpos"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Climat": {
    "display_name": "Climat",
    "merchant_id": "a68f96f0-e52a-11ef-81f1-711857bffa02",
    "venue_type": "restaurant",
    "on_app_date": "2025-02-07",
    "descriptors_partial": [
      "Climat"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": [
      "Lsp",
      "WREN CLIMATE, PBC",
      "WREN CLIMATE PBC"
    ]
  },
  "Detroit Slims": {
    "display_name": "Detroit Slims",
    "merchant_id": "ab707c73-b60f-3408-9bbf-2a8829a5a2bd",
    "venue_type": "restaurant",
    "on_app_date": "2025-05-21",
    "descriptors_partial": [
      "Detroit Slims"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Diecast": {
    "display_name": "Diecast",
    "merchant_id": "9abff70a-aef0-3e27-8f3a-6c4e4553f344",
    "venue_type": "bar",
    "on_app_date": "2024-10-03",
    "descriptors_partial": [
      "Leno Ex Machina",
      "DIECASTMCR"
    ],
    "descriptors_exact": [
      "Diecast LTD"
    ],
    "descriptors_exclude": []
  },
  "Dogtown": {
    "display_name": "Dogtown",
    "merchant_id": "66ded1d1-ccd7-361f-9af9-f52c3651e6d5",
    "venue_type": "bar",
    "on_app_date": "2025-02-28",
    "descriptors_partial": [
      "dogtown"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": [
      "Skateboards"
    ]
  },
  "Doug's": {
    "display_name": "Doug's",
    "merchant_id": "7639bbdc-6dc0-3e97-a1c3-443e2a9bccc1",
    "venue_type": "bar",
    "on_app_date": "2025-02-07",
    "descriptors_partial": [
      "Dougs Burgers",
      "Doug's Burgers",
      "Dougs",
      "Doug's",
      "doug s"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "El Bandito": {
    "display_name": "El Bandito",
    "merchant_id": "f7bffab7-630f-33b7-af74-d398ca72dde1",
    "venue_type": "bar",
    "on_app_date": "2025-03-25",
    "descriptors_partial": [
      "El Bandito"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Fort Coffee": {
    "display_name": "Fort Coffee",
    "merchant_id": "87e072ac-4c4e-4998-95e2-76da993450da",
    "venue_type": "cafe",
    "on_app_date": "2024-09-20",
    "descriptors_partial": [
      "SQ *FORT COFFEE",
      "Fort Coffee"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Gloria's": {
    "display_name": "Gloria's",
    "merchant_id": "884c7c93-2426-4e53-b38b-ea254dc734e3",
    "venue_type": "bar",
    "on_app_date": "2025-07-10",
    "descriptors_partial": [
      "Gloria's"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": [
      "GLORIA'S TAKEAWAY LIMI"
    ]
  },
  "Half Dozen Other": {
    "display_name": "Half Dozen Other",
    "merchant_id": "e5c3c7b0-4169-11f0-9829-b7aa6883c0cc",
    "venue_type": "cafe",
    "on_app_date": "2025-06-04",
    "descriptors_partial": [
      "Half Dozen Other"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Invisible Wind Factory": {
    "display_name": "Invisible Wind Factory",
    "merchant_id": "0309b8de-56ee-361f-a7cd-96f1a4f28a21",
    "venue_type": "bar",
    "on_app_date": "2025-05-23",
    "descriptors_partial": [
      "INVISIBLE WIND FACTORY",
      "Invisible Wind"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Junior Jackson's": {
    "display_name": "Junior Jackson's",
    "merchant_id": "0202bc20-f5c9-11ef-8c8f-11ca854922fa",
    "venue_type": "bar",
    "on_app_date": "2025-02-28",
    "descriptors_partial": [
      "Junior Jac"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Junkyard Golf Club Liverpool": {
    "display_name": "Junkyard Golf Club Liverpool",
    "merchant_id": "5f56f860-4136-11f0-b269-0df72287b411",
    "venue_type": "activity",
    "on_app_date": "2025-06-04",
    "descriptors_partial": [
      "Junkyard Golf",
      "Junkyard G"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Junkyard Golf Club Manchester": {
    "display_name": "Junkyard Golf Club Manchester",
    "merchant_id": "b04326fa-7a3f-3583-a383-5e4683d815f2",
    "venue_type": "activity",
    "on_app_date": "2025-06-04",
    "descriptors_partial": [
      "Junkyard Golf",
      "Junkyard G"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Kazimier Garden": {
    "display_name": "Kazimier Garden",
    "merchant_id": "420f42b0-37b5-11f0-88f6-270e54e05b09",
    "venue_type": "bar",
    "on_app_date": "2025-05-23",
    "descriptors_partial": [
      "KAZIMIER GARDEN"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Loretta's Parkside Tavern": {
    "display_name": "Loretta's Parkside Tavern",
    "merchant_id": "9392e13a-f8da-46f6-af55-c281f2fff40d",
    "venue_type": "bar",
    "on_app_date": "2025-07-10",
    "descriptors_partial": [
      "Loretta"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Lost Cat": {
    "display_name": "Lost Cat",
    "merchant_id": "89e6d4ad-1e9f-379b-aeb7-f0ee2defa366",
    "venue_type": "bar",
    "on_app_date": "2025-02-28",
    "descriptors_partial": [
      "Lost Cat"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Madre": {
    "display_name": "Madre",
    "merchant_id": "ca55238f-1340-37f8-bfc7-d510913cb1dc",
    "venue_type": "restaurant",
    "on_app_date": "2024-04-22",
    "descriptors_partial": [
      "Madre"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": [
      "Tu Madre - Brentwo",
      "La Tarta Madre De Cris",
      "PANIFICIO MADRE TERRA. TORINO          IT",
      "LA TARTA MADRE DE CRIS (VIA APPLE PAY), 8.40 EUR RATE 0.8666/GBP, ON 14-09-2025 NON-STERLING TRANSACTION FEE"
    ]
  },
  "Manolo": {
    "display_name": "Manolo",
    "merchant_id": "eeea1470-f2c2-11ef-9104-5bd906bad59c",
    "venue_type": "bar",
    "on_app_date": "2025-03-25",
    "descriptors_partial": [
      "Graffiti",
      "Graffiti Spiri"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Maray Manchester": {
    "display_name": "Maray Manchester",
    "merchant_id": "4d44d94f-d583-3f7d-831b-645a1f9099e9",
    "venue_type": "restaurant",
    "on_app_date": "2024-11-07",
    "descriptors_partial": [],
    "descriptors_exact": ['Maray', 'Maray Manchester'],
    "descriptors_exclude": [
      "Maray.co.uk"
    ]
  },
  "Maray Liverpool": {
    "display_name": "Maray Liverpool",
    "merchant_id": "4d44d94f-d583-3f7d-831b-645a1f9099e9",
    "venue_type": "restaurant",
    "on_app_date": "2025-05-16",
    "descriptors_partial": [],
    "descriptors_exact": ['Maray Liverpool', 'Maray Bold Street', 'Maray Albert Dock'],
    "descriptors_exclude": [
      "Maray.co.uk"
    ]
  },
  "Maricarmen": {
    "display_name": "Maricarmen",
    "merchant_id": "37675b80-4841-11f0-837a-dbe8d5b28bbd",
    "venue_type": "restaurant",
    "on_app_date": "2025-06-13",
    "descriptors_partial": [
      "Maricarmen"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Medlock Canteen": {
    "display_name": "Medlock Canteen",
    "merchant_id": "3119effc-7878-3717-8f39-58be9ecd98bc",
    "venue_type": "restaurant",
    "on_app_date": "2024-04-22",
    "descriptors_partial": [
      "Medlock"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Motel": {
    "display_name": "Motel",
    "merchant_id": "0064d116-2686-43ba-9f7d-2ca986828eda",
    "venue_type": "bar",
    "on_app_date": "2025-07-10",
    "descriptors_partial": [],
    "descriptors_exact": [
      "Motel"
    ],
    "descriptors_exclude": []
  },
  "Nell's Pizza": {
    "display_name": "Nell's Pizza",
    "merchant_id": "580d1ab8-b012-3e10-8910-0ff44efeeb53",
    "venue_type": "restaurant",
    "on_app_date": "2025-06-19",
    "weekly_cap": 3000,
    "capped_weeks": [
      "2025-07-07",
      "2025-07-14",
      "2025-07-21",
      "2025-07-28",
      "2025-08-04",
      "2025-08-11",
      "2025-08-18",
      "2025-08-25",
      "2025-09-01",
      "2025-09-08",
      "2025-09-15",
      "2025-09-22",
      "2025-09-29",
      "2025-10-06",
      "2025-10-13",
      "2025-10-20",
      "2025-10-27"
    ],
    "descriptors_partial": [
      "Nell's",
      "Nells Pizza",
      "The Beagle",
      "DOJO*NELL S"
    ],
    "descriptors_exact": [
      "Common"
    ],
    "descriptors_exclude": [
      "O'Connell",
      "OWD NELL'S TAVERN",
      "Owd Nell's Tave"
    ]
  },
  "Nightcap": {
    "display_name": "Nightcap",
    "merchant_id": "dbcc1038-5a10-498c-a3e0-d7185a12fd45",
    "venue_type": "bar",
    "on_app_date": "2024-09-23",
    "descriptors_partial": [
      "nightcap",
      "night cap"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Nord": {
    "display_name": "Nord",
    "merchant_id": "d56299b0-f2c6-11ef-87d6-ad1e50bc5f9d",
    "venue_type": "restaurant",
    "on_app_date": "2025-03-25",
    "descriptors_partial": [],
    "descriptors_exact": [
      "Nord"
    ],
    "descriptors_exclude": []
  },
  "Petit Cafe": {
    "display_name": "Petit Cafe",
    "merchant_id": "37f02fe0-37f2-439c-b926-cc9c333208e1",
    "venue_type": "cafe",
    "on_app_date": "2025-07-10",
    "descriptors_partial": [
      "Petit Cafe"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Pogue Mahone": {
    "display_name": "Pogue Mahone",
    "merchant_id": "871dcb05-40aa-4b79-923f-84b6566f88dc",
    "venue_type": "bar",
    "on_app_date": "2025-07-10",
    "descriptors_partial": [
      "Pogue Mah"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Pollen Bakery": {
    "display_name": "Pollen Bakery",
    "merchant_id": "261fadf3-043d-3c6f-ae6e-34390d5b035c",
    "venue_type": "cafe",
    "on_app_date": "2024-04-10",
    "descriptors_partial": [
      "Pollen",
      "TST-Pollen",
      "smores lim manchester",
      "smores limited",
      "POLLENSA"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": [
      "PUCK",
      "Pollencia",
      "Pollenca",
      "Pollenza",
      "PUERTOPOLLEN",
      "Estanco N 1 Pto Pollen",
      "Can Pescador-p Pollens"
    ]
  },
  "Pot Kettle Black": {
    "display_name": "Pot Kettle Black",
    "merchant_id": "ae867c80-414a-11f0-af85-214284592014",
    "venue_type": "cafe",
    "on_app_date": "2025-06-04",
    "weekly_cap": 1200,
    "capped_weeks": [
      "2025-09-01",
      "2025-09-08",
      "2025-09-15",
      "2025-09-22",
      "2025-09-29",
      "2025-10-06",
      "2025-10-13",
      "2025-10-20",
      "2025-10-27"
    ],
    "descriptors_partial": [
      "Pot Kettle Black",
      "Angel Gardens",
      "Barton Square",
      "Barton Arcade",
      "PKB"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": [
      "AIRBNB",
      "Moda"
    ]
  },
  "Queens Wine Bar & Bistro": {
    "display_name": "Queens Wine Bar & Bistro",
    "merchant_id": "d62ecb90-362b-11f0-bb9e-a50d4a8ee1c3",
    "venue_type": "restaurant",
    "on_app_date": "2025-05-21",
    "descriptors_partial": [
      "QUEENS WINE BAR",
      "QUEENS BISTRO"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Ramona": {
    "display_name": "Ramona",
    "merchant_id": "191b7168-d1d9-3654-8d17-0c88dab2d8c4",
    "venue_type": "restaurant",
    "on_app_date": "2024-11-22",
    "descriptors_partial": [
      "ramona"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Red Light": {
    "display_name": "Red Light",
    "merchant_id": "607c7e7c-f5ed-3cf0-bd11-9c7fb32d6ad3",
    "venue_type": "bar",
    "on_app_date": "2025-04-18",
    "descriptors_partial": [
      "red light"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": [
      "red light secrets",
      "RED LIGHT BAR AMSTERDAM NL",
      "RED LIGHT BAR B.V.AMSTERDAM NL",
      "Red Light Bar B.V.",
      "Red Light Pub"
    ]
  },
  "Salon Madre": {
    "display_name": "Salon Madre",
    "merchant_id": "5bb755a0-e52f-11ef-8d76-3185af106d97",
    "venue_type": "bar",
    "on_app_date": "2025-02-07",
    "descriptors_partial": [
      "Madre Salon"
    ],
    "descriptors_exact": [
      "Madre Salon"
    ],
    "descriptors_exclude": []
  },
  "Salt Dogs Slim's": {
    "display_name": "Salt Dogs Slim's",
    "merchant_id": "c3577f4a-7450-3a1a-a3a3-c661600746f6",
    "venue_type": "bar",
    "on_app_date": "2024-07-08",
    "descriptors_partial": [
      "Salt Dogs Slims",
      "Salt Dog Slims"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "The One O'Clock Gun": {
    "display_name": "The One O'Clock Gun",
    "merchant_id": "18b7da0b-43d7-3b41-a5a5-8164e5d13b9e",
    "venue_type": "bar",
    "on_app_date": "2025-05-16",
    "descriptors_partial": [
      "The One O'clock Gun"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Three Piggies": {
    "display_name": "Three Piggies",
    "merchant_id": "543f11f0-5da2-11f0-8753-49e28d57772f",
    "venue_type": "cafe",
    "on_app_date": "2025-07-10",
    "descriptors_partial": [
      "Three Piggies"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Teddy's": {
    "display_name": "Teddy's",
    "merchant_id": "5ff42c3b-3795-4beb-8fe5-4ea23bc3dd19",
    "venue_type": "bar",
    "on_app_date": "2025-07-10",
    "descriptors_partial": [
      "Teddy's"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "The Hightown Inn": {
    "display_name": "The Hightown Inn",
    "merchant_id": "c8b6c590-f2d2-11ef-83ad-bd6f73819144",
    "venue_type": "bar",
    "on_app_date": "2025-03-25",
    "descriptors_partial": [
      "Hightown Inn"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "The Wayfarer": {
    "display_name": "The Wayfarer",
    "merchant_id": "67a6821d-a43b-4077-9457-a7f14eb81f11",
    "venue_type": "bar",
    "on_app_date": "2024-09-10",
    "descriptors_partial": [
      "Wayfarer"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": [
      "CLR*The Wayfarer Wigan           GB"
    ]
  },
  "The Freemount": {
    "display_name": "The Freemount",
    "merchant_id": "7703bde7-4be5-3605-9cd6-950a56bdbb52",
    "venue_type": "bar",
    "on_app_date": "2024-09-02",
    "descriptors_partial": [
      "Freemount"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Wolf At The Door": {
    "display_name": "Wolf At The Door",
    "merchant_id": "f5754087-5dfa-3232-b9f2-7b94c79541d4",
    "venue_type": "bar",
    "on_app_date": "2025-02-28",
    "descriptors_partial": [
      "Wolf At T"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Nova Scotia": {
    "display_name": "Nova Scotia",
    "merchant_id": "f6c55c7e-e031-4290-a248-3ae11b90fb7c",
    "venue_type": "bar",
    "on_app_date": "2025-08-14",
    "descriptors_partial": [
      "Nova Scotia",
      "WWW.NOVASCOTIALIVELIVERPOOL"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": [
      "Nova Scotia Bristol",
      "NOVA SCOTIA LIVERP SALARY"
    ]
  },
  "Newington Temple": {
    "display_name": "Newington Temple",
    "merchant_id": "1b71e655-731f-440d-a2dd-8a2a6a587045",
    "venue_type": "bar",
    "on_app_date": "2025-08-14",
    "descriptors_partial": [
      "Newington Temple"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Arts Bar": {
    "display_name": "Arts Bar",
    "merchant_id": "e2355d72-7181-4d37-952f-7c11a6376b42",
    "venue_type": "bar",
    "on_app_date": "2025-08-14",
    "descriptors_partial": [
      "Arts Bar Hope St",
      "Arts Bar Baltic"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Ma Boyle's Alehouse & Eatery": {
    "display_name": "Ma Boyle's Alehouse & Eatery",
    "merchant_id": "74b96c44-a84f-4a42-9b12-3fe72609243b",
    "venue_type": "bar",
    "on_app_date": "2025-08-14",
    "descriptors_partial": [
      "Ma Boyles Alehouse and",
      "Ma Boyles AlehouseLiverpool"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": [
      "MA BOYLES DIRECTORS LOAN",
      "MA BOYLES EATERY A SALARY",
      "MA BOYLES EATERY A MAPUBS",
      "MA BOYLES EATERY & COOL"
    ]
  },
  "Tempest on Tithebarn": {
    "display_name": "Tempest on Tithebarn",
    "merchant_id": "9c1f2eb4-5ffd-45c6-a725-5a77506b0d06",
    "venue_type": "bar",
    "on_app_date": "2025-08-14",
    "descriptors_partial": [
      "Tempest on Tithebarn",
      "Tempest on TithebaLiverpool"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Acai and the Tribe": {
    "display_name": "Acai and the Tribe",
    "merchant_id": "d9a9af79-3b4f-4917-b31c-c30d08f97162",
    "venue_type": "cafe",
    "on_app_date": "2025-08-19",
    "descriptors_partial": [
      "Acai and the tribe",
      "SQ *ACAI AND TH",
      "Sq *altrincham - Shaws",
      "SQ *ACAI & THE TR",
      "Acai & The Tribe",
      "SQ *ACAI & THE"
    ],
    "descriptors_exact": [
      "SQ *MANCHESTER - DEANSGAT",
      "Manchester - Deans"
    ],
    "descriptors_exclude": []
  },
  "Pasta Cosa": {
    "display_name": "Pasta Cosa",
    "merchant_id": "6d35d344-7b7d-49ca-a0af-104d1baadfde",
    "venue_type": "restaurant",
    "on_app_date": "2025-09-05",
    "descriptors_partial": [
      "ZETTLE_*PASTA COSA",
      "PASTA COSA",
      "ZETTLE *PASTA COSA"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Francie's Focaccia & Coffee": {
    "display_name": "Francie's Focaccia & Coffee",
    "merchant_id": "15462224-82bc-4d77-bc6c-c686adfad233",
    "venue_type": "cafe",
    "on_app_date": "2025-09-05",
    "descriptors_partial": [
      "FRANCIES FOCACCIA",
      "SQ *FRANCIE'S FOCACCIA",
      "SQ *FRANCIE'S FOCA",
      "FRANCIE'S FOCACCIA"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Bars at Freight Island": {
    "display_name": "Bars at Freight Island",
    "merchant_id": "2957bf87-cc22-41b3-84cb-6af8b0e29b6f",
    "venue_type": "bar",
    "on_app_date": "2025-09-19",
    "descriptors_partial": [
      "Bars at Freight Island"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Gooey": {
    "display_name": "Gooey",
    "merchant_id": "85738341-6f04-3d85-8380-ccd0d38fc710",
    "venue_type": "cafe",
    "on_app_date": "2025-09-19",
    "descriptors_partial": [
      "gooey"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Onda": {
    "display_name": "Onda",
    "merchant_id": "37ef5141-d086-4990-893d-2fc803df622a",
    "venue_type": "restaurant",
    "on_app_date": "2025-09-30",
    "descriptors_partial": [
      "ONDA MANCHESTER"
    ],
    "descriptors_exact": [
      "Onda",
      "Onda Pasta Bar",
      "ONDA MANCHESTER GB"
    ],
    "descriptors_exclude": [
      "Honda"
    ]
  },
  "Freight Island Bars": {
    "display_name": "Freight Island Bars",
    "merchant_id": "2957bf87-cc22-41b3-84cb-6af8b0e29b6f",
    "venue_type": "bar",
    "on_app_date": "2025-09-05",
    "descriptors_partial": [
      "Freight Island Bars",
      "Freight Island Bar",
      "SQ *FREIGHT ISLAND BARS",
      "SQ *FREIGHT ISLAND BAR",
      "SQ *FREIGHT ISLANDBAR",
      "FREIGHT ISLANDBAR"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Gooey": {
    "display_name": "Gooey",
    "merchant_id": "85738341-6f04-3d85-8380-ccd0d38fc710",
    "venue_type": "cafe",
    "on_app_date": "2025-09-05",
    "descriptors_partial": [
      "gooey"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Gost": {
    "display_name": "Gost",
    "merchant_id": "b2ab779f-614c-49d2-8fc2-d8b1e5c6cc2f",
    "venue_type": "restaurant",
    "on_app_date": "2025-10-01",
    "descriptors_partial": [
      "Gost Glasgow"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "The Noble": {
    "display_name": "The Noble",
    "merchant_id": "f703e9b0-a477-4cc8-9d9a-2f53c95c3991",
    "venue_type": "bar",
    "on_app_date": "2025-10-01",
    "descriptors_partial": [
      "The Noble Glasgow",
      "The Noble"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": [
      "THE NOBLE LEISURE",
      "THE NOBLE BEAN"
    ]
  },
  "The Clubhouse": {
    "display_name": "The Clubhouse",
    "merchant_id": "e7791cda-455b-4373-9169-f78794fba388",
    "venue_type": "bar",
    "on_app_date": "2025-10-01",
    "descriptors_partial": [
      "The Clubhouse Glasgow"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Nonna Said": {
    "display_name": "Nonna Said",
    "merchant_id": "4fcf534b-7fd7-4e89-84e6-26a2abec5c81",
    "venue_type": "restaurant",
    "on_app_date": "2025-10-01",
    "descriptors_partial": [
      "Nonna Said Glasgow",
      "Nonna Said"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Maison by GLASCHU": {
    "display_name": "Maison by GLASCHU",
    "merchant_id": "ba61010e-609d-4da0-a6de-47b1a959ec13",
    "venue_type": "restaurant",
    "on_app_date": "2025-10-01",
    "descriptors_partial": [
      "Maison by Glaschu"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "GLASCHU": {
    "display_name": "GLASCHU",
    "merchant_id": "1b73529a-b9f4-4a73-ba02-5f4e2e2686ab",
    "venue_type": "restaurant",
    "on_app_date": "2025-10-01",
    "descriptors_partial": [
      "Glaschu Glasgow",
      "Glaschu Restaurant"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "The Corset Club": {
    "display_name": "The Corset Club",
    "merchant_id": "2fe317f2-f8a9-4007-bd20-91e5a7ea69bc",
    "venue_type": "bar",
    "on_app_date": "2025-10-01",
    "descriptors_partial": [
      "The Corset Club Glasgow",
      "The Corset Club"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "El Santo": {
    "display_name": "El Santo",
    "merchant_id": "ac203a76-06e1-4ac0-a317-5e72781eb630",
    "venue_type": "restaurant",
    "on_app_date": "2025-10-01",
    "descriptors_partial": [
      "El Santo Glasgow"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Scran + Roadie": {
    "display_name": "Scran + Roadie",
    "merchant_id": "bfbc649c-0fe6-4bc8-8b04-90e2be135952",
    "venue_type": "restaurant",
    "on_app_date": "2025-10-01",
    "descriptors_partial": [
      "Scran Glasgow"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Ralph & Finns": {
    "display_name": "Ralph & Finns",
    "merchant_id": "bb7a756a-6f29-430e-a97e-56366ac49f47",
    "venue_type": "restaurant",
    "on_app_date": "2025-10-01",
    "descriptors_partial": [
      "Ralph and Finns"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Zibibbo": {
    "display_name": "Zibibbo",
    "merchant_id": "53b41a58-7a74-4636-8a1d-aed77141956b",
    "venue_type": "restaurant",
    "on_app_date": "2025-10-01",
    "descriptors_partial": [
      "Zibibbo Glasgow",
      "Zibibbo"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": [
      "/Zibibbo"
    ]
  },
  "Vroni's Wine Bar": {
    "display_name": "Vroni's Wine Bar",
    "merchant_id": "984f4bf6-d792-4fd7-b429-1b33eb4bdff0",
    "venue_type": "bar",
    "on_app_date": "2025-10-01",
    "descriptors_partial": [
      "VRONIS GLASGOW",
      "VRONIS"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "Malo Wine & Negroni": {
    "display_name": "Malo Wine & Negroni",
    "merchant_id": "c0e2bda2-4fc7-4dd1-99f0-09a7fe4f872e",
    "venue_type": "bar",
    "on_app_date": "2025-10-01",
    "descriptors_partial": [
      "Malo Glasgow"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "BAAD - Barra's Art & Design": {
    "display_name": "BAAD - Barra's Art & Design",
    "merchant_id": "new-id-needed",
    "venue_type": "activity",
    "on_app_date": "2025-10-01",
    "descriptors_partial": [],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "The Gannet": {
    "display_name": "The Gannet",
    "merchant_id": "44fb7abe-b137-4fef-8073-d250f0a57f10",
    "venue_type": "restaurant",
    "on_app_date": "2025-10-01",
    "descriptors_partial": [
      "The Gannet Glasgow",
      "The Gannet"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  },
  "The Delphine": {
    "display_name": "The Delphine",
    "merchant_id": "9cbec363-085e-4f09-9dd2-7a1fa73dd5ee",
    "venue_type": "restaurant",
    "on_app_date": "2025-10-01",
    "descriptors_partial": [
      "The Delphine Glasgow",
      "The Delphine"
    ],
    "descriptors_exact": [],
    "descriptors_exclude": []
  }
}

GROUP_CONFIG = {
    "Abuela Holdings": {
        "merchants": [
            "Madre",
            "Salon Madre",
            "Medlock Canteen",
            "Amber's",
            "Doug's"
        ],
        "loan_credits": 760000,
        "total_spend": 0
    },
    "Bigger Boat Leisure LTD": {
        "merchants": [
            "Bunny Jackson's",
            "Bunny's Country Club",
            "Bunny's Karaoke",
            "Dogtown",
            "Junior Jackson's",
            "Lost Cat",
            "Wolf At The Door"
        ],
        "loan_credits": 400000,
        "total_spend": 0
    },
    "Bundobust LTD": {
        "merchants": [
            "Bundobust"
        ],
        "loan_credits": 90000,
        "total_spend": 0
    },
    "Covino LTD": {
        "merchants": [
            "Climat"
        ],
        "loan_credits": 120000,
        "total_spend": 0
    },
    "Caspertron LTD": {
        "merchants": [
            "Diecast",
            "Ramona",
            "Detroit Slims"
        ],
        "loan_credits": 1080000,
        "total_spend": 0
    },
     "Common and Co": {
        "merchants": [
            "Nell's Pizza"
        ],
        "loan_credits": 60000,
        "total_spend": 0
    },
    "DGB Hospitality": {
        "merchants": [
            "Motel",
            "Teddy's",
            "Gloria's",
            "Petit Cafe",
            "Loretta's Parkside Tavern",
            "Pogue Mahone",
            "Three Piggies"
        ],
        "loan_credits": 100000,
        "total_spend": 0
    },
    "Falafale LTD": {
        "merchants": [
            "Maray Liverpool",
            "Maray Manchester",
            "The One O'Clock Gun"
        ],
        "loan_credits": 390000,
        "total_spend": 0
    },
    "Fort Coffee": {
        "merchants": [
            "Fort Coffee"
        ],
        "loan_credits": 20000,
        "total_spend": 0
    },
    "The Hightown Inn": {
        "merchants": [
            "The Hightown Inn"
        ],
        "loan_credits": 50000,
        "total_spend": 0
    },
    "GSG Hospitality": {
        "merchants": [
            "Bold Street Coffee",
            "El Bandito",
            "Manolo",
            "Nord",
            "Salt Dogs Slim's",
            "The Hightown Inn"
        ],
        "loan_credits": 310000,
        "total_spend": 0
    },
    "Invisible Wind Factory": {
        "merchants": [
            "Invisible Wind Factory",
            "Kazimier Garden"
        ],
        "loan_credits": 40000,
        "total_spend": 0
    },
    "Junkyard Golf": {
        "merchants": [
            "Junkyard Golf Club Liverpool",
            "Junkyard Golf Club Manchester"
        ],
        "loan_credits": 40000,
        "total_spend": 0
    },
    "Nunez Coll LTD": {
        "merchants": [
            "Maricarmen"
        ],
        "loan_credits": 140000,
        "total_spend": 0
    },
    "PKB Bakery": {
        "merchants": [
            "Half Dozen Other"
        ],
        "loan_credits": 40000,
        "total_spend": 0
    },
    "Pot Kettle Black LTD": {
        "merchants": [
            "Pot Kettle Black"
        ],
        "loan_credits": 60000,
        "total_spend": 0
    },
    "Pollen": {
        "merchants": [
            "Pollen Bakery"
        ],
        "loan_credits": 1,
        "total_spend": 0
    },
    "QNS Bistros LTD": {
        "merchants": [
            "Queens Wine Bar & Bistro"
        ],
        "loan_credits": 40000,
        "total_spend": 0
    },
    "Red Light": {
        "merchants": [
            "Red Light"
        ],
        "loan_credits": 20000,
        "total_spend": 0
    },
    "Urban Village Bars LTD": {
        "merchants": [
            "Another Heart to Feed",
            "Nightcap",
            "Affleck & Brown",
            "The Freemount",
            "The Wayfarer"
        ],
        "loan_credits": 440000,
        "total_spend": 0
    },
    "Ma Boyles Eatery & Alehouse Ltd": {
        "merchants": [
            "Ma Boyle's Alehouse & Eatery",
            "Tempest on Tithebarn",
            "Newington Temple",
            "Nova Scotia"
        ],
        "loan_credits": 40000,
        "total_spend": 0
    },
    "Arts Bar Ltd": {
        "merchants": [
            "Arts Bar"
        ],
        "loan_credits": 20000,
        "total_spend": 0
    },
    "Acai and the Tribe Ltd": {
        "merchants": [
            "Acai and the Tribe"
        ],
        "loan_credits": 40000,
        "total_spend": 0
    },
    "Pasta Cosa Ltd": {
        "merchants": [
            "Pasta Cosa", "Francie's Focaccia & Coffee"
        ],
        "loan_credits": 40000,
        "total_spend": 0
    },
    "Freight Island Operations Limited": {
        "merchants": [
            "Bars at Freight Island"
        ],
        "loan_credits": 100000,
        "total_spend": 0
    },
    "Glasgow Bars Limited": {
        "merchants": [
            "Ralph & Finns",
            "Vroni's Wine Bar",
            "Malo Wine & Negroni",
            "Zibibbo"
        ],
        "loan_credits": 40000,
        "total_spend": 0
    },
    "Superlative Dining Collection Ltd": {
        "merchants": [
            "GLASCHU",
            "Gost",
            #"The Duke's Umbrella",
            "The Clubhouse",
            "The Corset Club",
            "BAAD - Barra's Art & Design",
            "Nonna Said",
            "The Delphine",
            "Maison by GLASCHU",
            "The Noble"
        ],
        "loan_credits": 60000,
        "total_spend": 0
    },
    "GCDBH Ltd": {
        "merchants": [
            "Onda",
            "Gooey"
        ],
        "loan_credits": 40000,
        "total_spend": 0
    },
    "Elsanto 1DT Ltd": {
        "merchants": [
            "El Santo",
            "Scran + Roadie"
        ],
        "loan_credits": 80000,
        "total_spend": 0
    },
    "Chaud Behind Limited": {
        "merchants": [
            "The Gannet"
        ],
        "loan_credits": 40000,
        "total_spend": 0
    }
}


# Helper functions to access merchant data
def get_merchant_descriptors(merchant_name):
    """Get all descriptors for a specific merchant (legacy function - returns combined list)"""
    merchant_config = MERCHANT_CONFIG.get(merchant_name, {})
    partial = merchant_config.get("descriptors_partial", [])
    exact = merchant_config.get("descriptors_exact", [])
    return partial + exact

def get_merchant_partial_descriptors(merchant_name):
    """Get partial descriptors for a specific merchant"""
    return MERCHANT_CONFIG.get(merchant_name, {}).get("descriptors_partial", [])

def get_merchant_exact_descriptors(merchant_name):
    """Get exact descriptors for a specific merchant"""
    return MERCHANT_CONFIG.get(merchant_name, {}).get("descriptors_exact", [])

def get_merchant_exclude_descriptors(merchant_name):
    """Get exclusion descriptors for a specific merchant"""
    return MERCHANT_CONFIG.get(merchant_name, {}).get("descriptors_exclude", [])

def get_merchant_id(merchant_name):
    """Get merchant ID for a specific merchant"""
    return MERCHANT_CONFIG.get(merchant_name, {}).get("merchant_id", "")

def get_merchant_names():
    """Get list of all merchant names"""
    return list(MERCHANT_CONFIG.keys())

def get_csv_prefix(merchant_name):
    """Get CSV filename prefix for a merchant"""
    import re
    # Convert to lowercase, replace spaces with underscores, and remove special characters
    return re.sub(r'[^a-z0-9_]', '', merchant_name.lower().replace(' ', '_'))

def get_group_merchants(group_name):
    """Get list of merchants for a specific group"""
    return GROUP_CONFIG.get(group_name, {}).get("merchants", [])

def get_group_names():
    """Get list of all group names"""
    return list(GROUP_CONFIG.keys())

def get_merchant_group(merchant_name):
    """Get the group name for a specific merchant"""
    for group_name, group_data in GROUP_CONFIG.items():
        if merchant_name in group_data.get("merchants", []):
            return group_name
    return None

def get_merchant_venue_type(merchant_name):
    """Get the venue type for a specific merchant"""
    return MERCHANT_CONFIG.get(merchant_name, {}).get("venue_type", "unknown")

def get_merchant_on_app_date(merchant_name):
    """Get the on-app date for a specific merchant"""
    return MERCHANT_CONFIG.get(merchant_name, {}).get("on_app_date", None)

def get_merchant_weekly_cap(merchant_name):
    """Get the weekly cap amount for a specific merchant"""
    return MERCHANT_CONFIG.get(merchant_name, {}).get("weekly_cap", None)

def get_merchant_capped_weeks(merchant_name):
    """Get the list of capped weeks (Monday dates) for a specific merchant"""
    return MERCHANT_CONFIG.get(merchant_name, {}).get("capped_weeks", [])

def is_merchant_capped_for_week(merchant_name, week_monday_date):
    """Check if a merchant has a weekly cap for a specific week (Monday date)"""
    capped_weeks = get_merchant_capped_weeks(merchant_name)
    return week_monday_date in capped_weeks

def is_capped_merchant(merchant_name):
    """Check if a merchant has weekly cap configuration (is capped)"""
    merchant_config = MERCHANT_CONFIG.get(merchant_name, {})
    return 'weekly_cap' in merchant_config and merchant_config['weekly_cap'] is not None

def is_globally_excluded_transaction(transaction_info: str) -> bool:
    """Check if a transaction should be excluded based on global exclusion keywords"""
    if pd.isna(transaction_info) or transaction_info == "":
        return True  # Exclude empty transactions
    
    # Clean and normalize the transaction info
    transaction_info_cleaned = ' '.join(transaction_info.split())
    transaction_info_lower = transaction_info_cleaned.lower()
    
    # Check if any global exclusion keyword is contained in the transaction info
    for exclusion_keyword in GLOBAL_EXCLUSION_KEYWORDS:
        if exclusion_keyword.lower() in transaction_info_lower:
            return True
    
    return False

