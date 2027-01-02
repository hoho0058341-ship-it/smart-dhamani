/**
 * مكتبة صور المنتجات المدمجة (الإصدار الأول — 2027-01-01):
 * 12 قطاعاً و56 صورة منتج حقيقية رُوجعت بالعين قبل الاعتماد.
 * الجدول السحابي config/productImages يندمج فوقها لحظياً
 * (نفس الشكل: products: [{id, name, imageUrl, keywords}])
 * فتُضاف منتجات جديدة بسطر سحابي دون تحديث التطبيق.
 */
export interface ProductImageEntry {
  id: string;
  name: string;
  imageUrl: string;
  keywords: string[];
}

export interface ProductImageSector {
  id: string;
  name: string;
  products: ProductImageEntry[];
}

export const PRODUCT_IMAGE_SECTORS: ProductImageSector[] = [
  {
    id: "electronics",
    name: "إلكترونيات وجوالات وحاسبات",
    products: [
      {
        id: "smartphone",
        name: "جوال ذكي",
        imageUrl: "https://assets.tudingai.cn/blog/202607/phone-product-photo-retouch-guide/phone-clean-background-metal-frame.webp",
        keywords: ["جوال", "هاتف", "موبايل", "ايفون", "آيفون", "هواتف", "phone", "smartphone", "iphone"],
      },
      {
        id: "laptop",
        name: "لابتوب",
        imageUrl: "https://nnlaptops.com/products/apple-macbook-pro-14-inch-m2-pro-2023-m2-pro-16gb-512gb-1.webp?v=m1",
        keywords: ["لابتوب", "حاسب محمول", "ماك بوك", "نوت بوك", "laptop", "macbook", "notebook"],
      },
      {
        id: "tablet",
        name: "تابلت",
        imageUrl: "https://betaprofiles.com/img/device-images/iPad4,1.png",
        keywords: ["تابلت", "ايباد", "آيباد", "لوحي", "tablet", "ipad"],
      },
      {
        id: "smart-tv",
        name: "شاشة تلفزيون",
        imageUrl: "https://ebb.org/bkuhn/talks/FOSDEM-2017/img/tv-generic.jpg",
        keywords: ["شاشة", "تلفزيون", "تلفاز", "tv", "television", "شاشات", "تلفزيون سامسونج", "شاشة سامسونج"],
      },
      {
        id: "wireless-earbuds",
        name: "سماعات لاسلكية",
        imageUrl: "https://img-edg.joomcdn.net/29d691f6b84aca6f7d9c0eed6205438e3bd1c99c_original.jpeg",
        keywords: ["سماعات", "سماعة لاسلكية", "ايربودز", "earbuds", "airpods", "headphones", "سماعة", "سماعة بلوتوث"],
      },
      {
        id: "smartwatch",
        name: "ساعة ذكية",
        imageUrl: "https://cdn11.bigcommerce.com/s-hneimotl3z/images/stencil/1280x1280/products/77/545/6__10370.1752924335.jpg?c=1",
        keywords: ["ساعة ذكية", "smartwatch", "apple watch", "ساعة", "ساعات ذكية", "ساعة ابل", "آبل واتش"],
      },
    ],
  },
  {
    id: "home-appliances",
    name: "أجهزة منزلية كبيرة وصغيرة",
    products: [
      {
        id: "refrigerator",
        name: "ثلاجة",
        imageUrl: "https://cdn.shopify.com/s/files/1/2655/7346/files/P65514MSFW-E_close_door_1.jpg?v=1742558946",
        keywords: ["ثلاجة", "براد", "refrigerator", "fridge", "ثلاجات"],
      },
      {
        id: "washing-machine",
        name: "غسالة",
        imageUrl: "https://i.pinimg.com/originals/97/86/d7/9786d76e6d7435d7041c78e7d02bbf53.png",
        keywords: ["غسالة", "غسالات", "washing machine", "washer"],
      },
      {
        id: "microwave",
        name: "مايكرويف",
        imageUrl: "https://panahman.com/wp-content/uploads/2026/10/pnmb-c3736f384a4bea3f4c2b753a-420x420.png",
        keywords: ["مايكرويف", "ميكرويف", "microwave"],
      },
      {
        id: "oven-stove",
        name: "فرن غاز",
        imageUrl: "https://applianceservicetoronto.com/wp-content/uploads/2026/04/Gas-Oven-1.png",
        keywords: ["فرن", "بوتاجاز", "موقد", "stove", "oven", "cooker", "أفران"],
      },
      {
        id: "vacuum-cleaner",
        name: "مكنسة كهربائية",
        imageUrl: "https://le-cdn.hibuwebsites.com/0089a00d3e0d46b6bb824ca8b4ab3887/dms3rep/multi/opt/olson-vacuum-cleaner-sales-and-service-hero-miele-6ea6e09a-2880w.jpg",
        keywords: ["مكنسة", "vacuum", "مكانس"],
      },
    ],
  },
  {
    id: "gold-jewelry",
    name: "ذهب ومجوهرات وساعات",
    products: [
      {
        id: "gold-necklace",
        name: "سلسال ذهب",
        imageUrl: "https://solazstudio-web.pages.dev/img/portfolio/fotografia-comercial-collar-cadena-dorada-fondo-blanco.webp",
        keywords: ["سلسال", "سلسلة ذهب", "قلادة", "عقد ذهب", "necklace"],
      },
      {
        id: "gold-ring",
        name: "خاتم ذهب",
        imageUrl: "https://i.etsystatic.com/16002877/r/il/36aff9/2684288408/il_fullxfull.2684288408_jkjh.jpg",
        keywords: ["خاتم", "دبلة", "ring", "خواتم"],
      },
      {
        id: "gold-earrings",
        name: "حلق ذهب",
        imageUrl: "https://cdn.pathedits.com/Images/posts/how-to-edit-jewelry-product-photos-like-a-pro/floating-shadow-jewelry-earrings-pendants.png",
        keywords: ["حلق", "أقراط", "اقراط", "earrings"],
      },
      {
        id: "gold-bracelet",
        name: "أسورة ذهب",
        imageUrl: "https://www.antoinesaliba.com/imagelib/gold/06-07-2026-14-05-17-brg13084y.jpg",
        keywords: ["أسورة", "اسورة", "غويشة", "سوار", "bracelet"],
      },
      {
        id: "luxury-watch",
        name: "ساعة فاخرة",
        imageUrl: "https://trade.stag.sprout.posi.info/wp-content/uploads/2026/11/IMG_3504-scaled-1-700x700.jpeg",
        keywords: ["ساعة يد", "ساعة فاخرة", "ساعات", "watch", "wristwatch"],
      },
    ],
  },
  {
    id: "furniture",
    name: "أثاث ومفروشات وديكور",
    products: [
      {
        id: "sofa",
        name: "كنبة",
        imageUrl: "https://cdn.vonwilmowsky.com/xtcommerce/widgets/MpKonfigurator/getImg/pageno/2/c/2365%7C140-11049~154-11358~221-10830/width/1920/sofa-faro-in-stoff--2-1920-2365.jpg",
        keywords: ["كنبة", "كنب", "صوفا", "أريكة", "sofa", "couch"],
      },
      {
        id: "dining-table",
        name: "طاولة طعام",
        imageUrl: "https://res.cloudinary.com/castlery/image/private/w_1995,f_auto,q_auto,c_fit/v1655215251/crusader/variants/40550094/Seb-Dining-Table-Regular-180cm-002-1655215248.jpg",
        keywords: ["طاولة طعام", "طاولة سفرة", "dining table", "طاولة", "طاولات"],
      },
      {
        id: "bed",
        name: "سرير",
        imageUrl: "https://cdn.shopify.com/s/files/1/0590/7283/9867/files/CoastwoodQueenBaseFrameWhitePaint4.jpg",
        keywords: ["سرير", "bed"],
      },
      {
        id: "wardrobe",
        name: "دولاب ملابس",
        imageUrl: "https://m.media-amazon.com/images/I/91c5k2ACbYL._AC_US500_.jpg",
        keywords: ["دولاب", "خزانة ملابس", "wardrobe", "closet", "خزانة"],
      },
      {
        id: "carpet",
        name: "سجادة",
        imageUrl: "https://honeycombspeechtherapy.com/wp-content/uploads/2024/01/rug.png",
        keywords: ["سجادة", "زولية", "موكيت", "carpet", "rug", "سجاد"],
      },
    ],
  },
  {
    id: "gaming",
    name: "ألعاب إلكترونية",
    products: [
      {
        id: "game-console",
        name: "جهاز ألعاب",
        imageUrl: "https://gamebees.store/ps5.png",
        keywords: ["بلايستيشن", "بلاي ستيشن", "اكس بوكس", "نينتندو", "جهاز ألعاب", "ps5", "ps4", "playstation", "xbox", "console", "بي اس 5", "بي اس5"],
      },
      {
        id: "game-controller",
        name: "يد تحكم",
        imageUrl: "https://vueplanner.com/wp-content/uploads/2020/10/video-game-controller.jpg",
        keywords: ["يد تحكم", "يده", "ذراع تحكم", "controller", "gamepad"],
      },
      {
        id: "gaming-headset",
        name: "سماعة قيمنق",
        imageUrl: "https://i.ebayimg.com/images/g/tNIAAOSwrO1jGIQI/s-l1200.jpg",
        keywords: ["سماعة قيمنق", "سماعة ألعاب", "gaming headset", "سماعات قيمنق", "سماعات ألعاب"],
      },
      {
        id: "gaming-chair",
        name: "كرسي قيمنق",
        imageUrl: "https://m.media-amazon.com/images/I/71lPIXHp8sL.jpg",
        keywords: ["كرسي قيمنق", "كرسي ألعاب", "gaming chair", "كراسي"],
      },
      {
        id: "gaming-monitor",
        name: "شاشة قيمنق",
        imageUrl: "https://www.datormagazin.se/wp-content/uploads/2022/10/huvud-7-1200x800.jpg",
        keywords: ["شاشة قيمنق", "شاشة ألعاب", "gaming monitor"],
      },
    ],
  },
  {
    id: "medical-optics",
    name: "نظارات وسمعيات وأجهزة طبية منزلية",
    products: [
      {
        id: "eyeglasses",
        name: "نظارة طبية",
        imageUrl: "https://f.lenstoo.com/goods/06576/black/black_3.jpg-glarge.webp",
        keywords: ["نظارة طبية", "نظارة نظر", "eyeglasses", "glasses", "نظارة", "نظارات طبية"],
      },
      {
        id: "sunglasses",
        name: "نظارة شمسية",
        imageUrl: "https://pdimg.dot-st.com/images/lecercleparrope/goods/itemImg105/1053437/item_1053437_detail_02_2026060216_z.jpg",
        keywords: ["نظارة شمسية", "sunglasses", "نظارات شمسية"],
      },
      {
        id: "hearing-aid",
        name: "سماعة أذن طبية",
        imageUrl: "https://windsorfamilyhearing.com/wp-content/uploads/2026/05/ChatGPT-Image-May-4-2026-01_48_49-PM.png",
        keywords: ["سماعة أذن", "سماعة طبية", "معين سمعي", "hearing aid"],
      },
      {
        id: "blood-pressure-monitor",
        name: "جهاز قياس ضغط",
        imageUrl: "https://trustedhomecaresolutions.com/wp-content/uploads/2019/01/15.1.jpg",
        keywords: ["قياس ضغط", "جهاز ضغط", "blood pressure"],
      },
      {
        id: "glucose-meter",
        name: "جهاز قياس سكر",
        imageUrl: "https://m.media-amazon.com/images/I/51e9ZqUG1BL.jpg",
        keywords: ["قياس سكر", "جهاز سكر", "glucose", "glucometer"],
      },
    ],
  },
  {
    id: "cars",
    name: "سيارات وقطع غيار وورش",
    products: [
      {
        id: "car-tire",
        name: "إطار سيارة",
        imageUrl: "https://i.ebayimg.com/images/g/6WAAAOSwazlnUWGg/s-l1600.jpg",
        keywords: ["إطار", "اطار", "كفر", "كفرات", "tire", "tyre"],
      },
      {
        id: "car-battery",
        name: "بطارية سيارة",
        imageUrl: "https://le-cdn.website-editor.net/md/and1/dms3rep/multi/opt/124277-2880w.jpeg",
        keywords: ["بطارية سيارة", "بطارية", "car battery"],
      },
      {
        id: "alloy-wheel",
        name: "جنط",
        imageUrl: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEjJA2ExN6k2X2762lXPDlEN_LHUAXbRl-dnbCh-Pr67VVXmBlkLQ2SUl2zBNrlm8WFUDq8xkHyBSm2uImN3ZDF5gVtM8NmrOmGDrMw2y5475R1qrqIwYcXs3CYaL2vJMQq3fx2u8d_O0HR-4cX3q1tPtfvLjR0V1K9ndsbigafNhuWL0NudrPHh5S-mWqY/s16000/new%20rim%20car%20wheel%20isolated%20on%20a%20white%20background.png",
        keywords: ["جنط", "جنوط", "ريم", "wheel", "rim"],
      },
      {
        id: "child-car-seat",
        name: "كرسي أطفال للسيارة",
        imageUrl: "https://media.centrepointstores.com/i/centrepoint/165483963-LB-N303a-BSRG130723_02-2100.jpg",
        keywords: ["كرسي أطفال للسيارة", "كرسي سيارة للأطفال", "child car seat", "car seat"],
      },
    ],
  },
  {
    id: "tools",
    name: "أدوات ومعدات",
    products: [
      {
        id: "cordless-drill",
        name: "دريل لاسلكي",
        imageUrl: "https://storage.doopedia.co.kr/upload/_upload/image5/1908/14/190814022907279/190814022907279_thumb_1024.jpg",
        keywords: ["دريل", "مثقاب", "شنيور", "drill"],
      },
      {
        id: "circular-saw",
        name: "منشار دائري",
        imageUrl: "https://cdn.leroymerlin.com.br/products/serra_circular_skil_5200_110v_90525302_6d9d_original.jpg",
        keywords: ["منشار", "saw"],
      },
      {
        id: "toolbox",
        name: "صندوق عدة",
        imageUrl: "https://api.gost.ua/storage/349392/f434cdb5-4e4b-49d4-96e4-e30b5f583a8f-61c855a76d63aaa090a5c28e7188c154.jpg",
        keywords: ["صندوق عدة", "شنطة عدة", "toolbox", "عدة"],
      },
      {
        id: "ladder",
        name: "سلم ألمنيوم",
        imageUrl: "https://sydneytools.com.au/assets/images/products/7/9/0/1/7901/C3390923585D9EBE3AEF16FBE795E6C52980CD5C70212B4D8D44E2B628D0E409/512x512/C3390923585D9EBE3AEF16FBE795E6C52980CD5C70212B4D8D44E2B628D0E409.jpeg",
        keywords: ["سلم", "سلالم", "ladder"],
      },
    ],
  },
  {
    id: "ac-cooling",
    name: "مكيفات وتبريد وتكييف",
    products: [
      {
        id: "split-ac",
        name: "مكيف سبليت",
        imageUrl: "https://www.unit-hvac.com/photo/ps177846285-7_000_to_24000_btu_h_wall_mounted_split_unit_wifi_control_r32_wall_mounted_ac_unit.jpg",
        keywords: ["مكيف سبليت", "سبليت", "تكييف سبليت", "split ac", "air conditioner", "مكيف", "مكيفات", "تكييف", "سبلت", "مكيف سبلت", "وحدة تكييف"],
      },
      {
        id: "window-ac",
        name: "مكيف شباك",
        imageUrl: "https://www.hsdsonline.com/wp-content/uploads/2022/02/MWA18ER72-4.webp",
        keywords: ["مكيف شباك", "window ac"],
      },
      {
        id: "chest-freezer",
        name: "فريزر أفقي",
        imageUrl: "https://electrodomesticos.com.do/media/catalog/product/cache/1/thumbnail/9df78eab33525d08d6e5fb8d27136e95/1/_/1_1408_1.jpg",
        keywords: ["فريزر", "ديب فريزر", "freezer"],
      },
      {
        id: "ceiling-fan",
        name: "مروحة سقف",
        imageUrl: "https://img8.grofrom.com/www.geshengceilingfans.com/uploads/GS2319.jpg",
        keywords: ["مروحة سقف", "مروحة", "ceiling fan", "fan", "مراوح"],
      },
    ],
  },
  {
    id: "sports",
    name: "أجهزة رياضية ولياقة",
    products: [
      {
        id: "treadmill",
        name: "جهاز مشي",
        imageUrl: "https://slimages.macysassets.com/is/image/MCY/products/7/optimized/31611568_fpx.tif?wid=1200&fmt=jpeg&qlt=100",
        keywords: ["جهاز مشي", "سير كهربائي", "سير مشي", "treadmill"],
      },
      {
        id: "exercise-bike",
        name: "دراجة تمارين",
        imageUrl: "https://fitness-index.hu/wp-content/uploads/2025/09/Taurus-Z9-teremkerekpar_4.jpg",
        keywords: ["دراجة تمارين", "دراجة ثابتة", "exercise bike", "دراجات"],
      },
      {
        id: "elliptical",
        name: "جهاز إهليجي",
        imageUrl: "https://www.brightway-germany.de/fileadmin/user_upload/product_images/EB9100.jpg",
        keywords: ["إهليجي", "اليبتكال", "elliptical"],
      },
      {
        id: "dumbbells",
        name: "دمبل / أثقال",
        imageUrl: "https://assets.myntassets.com/h_200,w_200,c_fill,g_auto/h_1440,q_75,w_1080/v1/assets/images/2025/FEBRUARY/18/Jr986FJ9_ed20cde56d9240d89a714269c14bd930.jpg",
        keywords: ["دمبل", "أثقال", "اثقال", "حديد", "dumbbell"],
      },
    ],
  },
  {
    id: "kitchen",
    name: "أدوات مطبخ كهربائية",
    products: [
      {
        id: "blender",
        name: "خلاط",
        imageUrl: "https://www.kitchencenter.cl/cdn/shop/files/14663Rcte-5.jpg?v=1704208607&width=990",
        keywords: ["خلاط", "blender"],
      },
      {
        id: "air-fryer",
        name: "قلاية هوائية",
        imageUrl: "https://i.ebayimg.com/images/g/-PMAAOSw8RdlZUMQ/s-l1200.jpg",
        keywords: ["قلاية هوائية", "قلاية", "air fryer"],
      },
      {
        id: "espresso-machine",
        name: "آلة اسبريسو",
        imageUrl: "https://www.bestpromptly.ai/static/images/templates/ecommerce3/product4.jpg",
        keywords: ["اسبريسو", "آلة قهوة", "ماكينة قهوة", "espresso", "coffee machine"],
      },
      {
        id: "electric-kettle",
        name: "غلاية كهربائية",
        imageUrl: "https://sc02.alicdn.com/kf/H6b2b2ed632c24aa1b4f238476ae0bc93B/201575691/H6b2b2ed632c24aa1b4f238476ae0bc93B.jpg",
        keywords: ["غلاية", "كاتل", "kettle"],
      },
      {
        id: "stand-mixer",
        name: "عجانة",
        imageUrl: "https://image.ibood.io/image/w1080a4-3/Z3M6Ly9pYm9vZC1nby1wcm9kdWN0aW9uLWdjcy1zdG9yYWdlL2ltYWdlcy9zb3VyY2UvNTUzNjQ3LnBuZw",
        keywords: ["عجانة", "عجان", "stand mixer", "mixer"],
      },
    ],
  },
  {
    id: "lighting",
    name: "إضاءة وكهربائيات منزلية",
    products: [
      {
        id: "chandelier",
        name: "ثريا",
        imageUrl: "https://thelighting-gallery.com/cdn/shop/files/pcd5020cgpn_1.png?v=1726118261&width=1080",
        keywords: ["ثريا", "نجفة", "chandelier"],
      },
      {
        id: "table-lamp",
        name: "مصباح طاولة",
        imageUrl: "https://wattveke.se/image/914/basic-straight-20-vit-Deborah-S-Brass.jpg",
        keywords: ["مصباح طاولة", "أباجورة طاولة", "table lamp", "مصباح", "أباجورة", "مصابيح"],
      },
      {
        id: "floor-lamp",
        name: "مصباح أرضي",
        imageUrl: "https://krasnodar.edisonlight.ru/upload/resize_cache/iblock/973/88os1qvfns99o2n7dc2owsjl37e5yt14/700_700_2/PHOTO_FR5371FL_01BS_on_w_standard_3_.jpeg",
        keywords: ["مصباح أرضي", "أباجورة أرضية", "floor lamp"],
      },
      {
        id: "ceiling-light",
        name: "إضاءة سقف",
        imageUrl: "https://media.adeo.com/marketplace/MKP/86147412/f58ad526b7ba967118f9587874f325ea.jpeg",
        keywords: ["إضاءة سقف", "لمبة سقف", "ceiling light", "لمبة", "إضاءة"],
      },
    ],
  },
];

