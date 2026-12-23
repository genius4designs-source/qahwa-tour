/* data.js — plan geometry (metres, from Mohammed's plan) + tour content */
const PLAN = {
  hall:  {x0:0, x1:7.0,  z0:0,  z1:21.0, h:4.0},   // الصالة الخارجية
  inner: {x0:7.0, x1:13.46, z0:9.0, z1:21.0, h:3.6}, // الصالة الداخلية
  doors: {
    front: {wall:'east', z0:10.30, z1:12.20},
    side:  {wall:'east', z0:14.80, z1:16.70},
    between:{wall:'divider', z0:15.60, z1:17.40},
    back:  {wall:'south', x0:5.07, x1:6.28}
  },
  store:  {x0:7.0,  x1:7.90, z0:9.0,  z1:15.50},
  kiosk:  {x0:7.0,  x1:7.90, z0:17.40, z1:21.0},
  buffet: {x0:7.90, x1:11.40, z0:17.50, z1:21.0},
  wc:     {x0:10.35, x1:11.40, z0:18.80, z1:21.0},
  bar:    {x0:6.25, x1:7.0,  z0:16.4, z1:19.6},
  seats:  {groups:22, per:6, aisle:1.15}
};

/* wall segments: a->b, thickness, height, material, openings along the wall [t0,t1] */
PLAN.walls = [
  {a:[0,0],    b:[0,21],    t:.25, h:4.0, m:'wood'},                       // west (wood + polycarbonate band)
  {a:[0,0],    b:[7,0],     t:.25, h:4.0, m:'woodDark'},                   // north (screen wall)
  {a:[7,0],    b:[7,9],     t:.25, h:4.0, m:'plaster'},                    // east, north of inner hall
  {a:[7,9],    b:[7,21],    t:.25, h:4.0, m:'plaster', open:[[15.6,17.4]]},// divider
  {a:[0,21],   b:[7,21],    t:.25, h:4.0, m:'plaster', open:[[5.07,6.28]]},// south of hall (back door)
  {a:[7,21],   b:[13.46,21],t:.25, h:3.6, m:'plaster'},                    // inner south
  {a:[7,9],    b:[13.46,9], t:.25, h:3.6, m:'plaster'},                    // inner north
  {a:[13.46,9],b:[13.46,21],t:.18, h:2.62, m:'glass', open:[[10.3,12.2],[14.8,16.7]]}, // inner east
  {a:[7.9,9],  b:[7.9,15.5],t:.12, h:3.0, m:'plaster'},                    // storage wall
  {a:[7.9,17.5],b:[11.4,17.5],t:.12,h:3.0, m:'plaster', open:[[9.7,11.1]]},// buffet north
  {a:[10.35,18.8],b:[11.4,18.8],t:.10,h:2.6,m:'plaster', open:[[10.5,11.2]]}, // wc north
  {a:[10.35,18.8],b:[10.35,21],t:.10,h:2.6,m:'plaster'},                   // wc / buffet
  {a:[7.9,17.4],b:[7.9,21],  t:.12, h:3.0, m:'plaster', open:[[17.5,19.2]]}// kiosk serving wall
];

/* seating groups: 8 left, 8 right (sofa against the wall) + 6 middle facing the screen */
PLAN.groups = [];
(function(){
  for(let i=0;i<8;i++) PLAN.groups.push({kind:'left', x:0.0, z:2.60+i*2.29, i:i});
  for(let i=0;i<6;i++) PLAN.groups.push({kind:'right', x:7.0, z:2.60+i*2.58, i:i});
  for(let i=0;i<8;i++) PLAN.groups.push({kind:'mid', x:3.5, z:2.90+i*2.35, i:i});
})();

const TEXT = {
  ar: {
    tagline:'جولة من المخطط إلى الصالة',
    hint:'اسكرول لتدخل من المدخل الأمامي',
    loading:'بنجهز الجولة…',
    endTitle:'خلصت الجولة',
    endBody:'الصالة الخارجية ٧ × ٢١ متر و١٣٢ مقعد، والصالة الداخلية فيها البوفيه والحمام والمخزن، والدور واحد.',
    back:'ارجع للمخطط',
    planLabel:'المخطط',
    fbTitle:'المتصفح مش مشغل WebGL',
    fbBody:'المخطط شغال عادي، بس الجولة ثلاثية الأبعاد محتاجة متصفح حديث. افتحها من كروم أو سفاري.',
    sheetTitle:'قهوة زمان',
    sheetSub:'مخطط أفقي — المقاسات بالمتر',
    legend:'الليجند',
    stops:[
      {id:'entry', name:'المدخل الأمامي', tag:'الصالة الداخلية',
       size:'٦.٤٦ × ١٢.٠٠ م', mat:'سيراميك كريمي، حوائط بني غامق، خشب',
       body:'المدخل الأمامي على الواجهة الشرقية، بيفتح على الصالة الداخلية. الباب زجاج بعرض ١.٩٠ متر والواجهة كلها زجاج على الشارع.'},
      {id:'buffet', name:'البوفيه', tag:'الصالة الداخلية',
       size:'٣.٥٠ × ٣.٥٠ م', mat:'خشب، سيراميك كريمي، نحاس',
       body:'البوفيه في الركن الجنوبي للصالة الداخلية، بيفتح على الصالة بفتحة ١.٤٠ متر. الكونتوار على الحيطة الجنوبية.'},
      {id:'wc', name:'الحمام', tag:'الصالة الداخلية',
       size:'١.٠٥ × ٢.٢٠ م', mat:'سيراميك، حوائط بني',
       body:'حمام صغير جنب البوفيه، بيفتح على الصالة الداخلية. مكانه في الركن الجنوبي الشرقي بعيد عن القعدات.'},
      {id:'kiosk', name:'كشك الشيشة', tag:'الصالة الداخلية',
       size:'٠.٩٠ × ٣.٦٠ م', mat:'خشب، نحاس',
       body:'كشك الشيشة في الشريط الضيق جنب المدخل اللي بين الصالتين، فالشيشة بتطلع للصالة الخارجية على طول من غير ما تعدي وسط القعدات.'},
      {id:'hall', name:'الصالة الخارجية', tag:'القعدات',
       size:'٧.٠٠ × ٢١.٠٠ م — ٢٢ قعدة / ١٣٢ مقعد', mat:'إنترلوك رمادي قديم بخطين حمر، حوائط خشب',
       body:'٢٢ قعدة في تلات صفوف، الممر بين الصفوف ١.١٥ متر. القعدات الوسطانية كلها متوجهة للشاشة، مفيش قعدات ضهر لضهر.'},
      {id:'screen', name:'الشاشة', tag:'الصالة الخارجية',
       size:'على الحائط الشمالي الطرفي', mat:'خشب غامق، حديد أسود',
       body:'الشاشة على الحائط الطرفي، وكل القعدات الوسطانية متوجهة ناحيتها. جمال الحديد الأسود شايل بروفايلات الليد.'},
      {id:'bar', name:'البار والديكور', tag:'الصالة الخارجية',
       size:'٣.٢٠ × ٠.٧٥ م', mat:'خشب، نحاس، سيراميك كريمي',
       body:'بار صغير للديكور على الحيطة الشرقية جنب مدخل الصالتين، عليه تحف وشيشة ديكور. ليه نقطة كهربا مخصوصة.'},
      {id:'back', name:'المدخل الخلفي', tag:'الصالة الخارجية',
       size:'١.٢٠ م فتحة', mat:'خشب',
       body:'المدخل الخلفي في الحائط الجنوبي، بيفتح على الزقاق اللي جنب المكان — مدخل تموين وخدمة.'}
    ],
    rulerStop:'وقفة'
  },
  en: {
    tagline:'A walk from the plan into the room',
    hint:'Scroll to walk in through the front door',
    loading:'Preparing the walk…',
    endTitle:'End of the walk',
    endBody:'The outer hall is 7 × 21 m with 132 seats; the inner hall holds the buffet, WC and store. One floor only.',
    back:'Back to the plan',
    planLabel:'Plan',
    fbTitle:'This browser has no WebGL',
    fbBody:'The plan still works, but the 3D walk needs a modern browser. Open it in Chrome or Safari.',
    sheetTitle:'Qahwa Zaman',
    sheetSub:'Floor plan — dimensions in metres',
    legend:'Legend',
    stops:[
      {id:'entry', name:'Front entrance', tag:'Inner hall',
       size:'6.46 × 12.00 m', mat:'Cream ceramic, dark brown walls, timber',
       body:'The front door sits on the east façade and opens into the inner hall. A 1.90 m glass door, with the façade glazed to the street.'},
      {id:'buffet', name:'Buffet', tag:'Inner hall',
       size:'3.50 × 3.50 m', mat:'Timber, cream ceramic, brass',
       body:'The buffet occupies the south corner of the inner hall, opening to it through a 1.40 m gap. The counter runs along the south wall.'},
      {id:'wc', name:'WC', tag:'Inner hall',
       size:'1.05 × 2.20 m', mat:'Ceramic, brown walls',
       body:'A small WC beside the buffet, opening onto the inner hall, tucked into the south-east corner away from the seating.'},
      {id:'kiosk', name:'Shisha kiosk', tag:'Inner hall',
       size:'0.90 × 3.60 m', mat:'Timber, brass',
       body:'The shisha kiosk sits in the narrow strip beside the door between the two halls, so shisha goes straight out to the outer hall without crossing the seating.'},
      {id:'hall', name:'Outer hall', tag:'Seating',
       size:'7.00 × 21.00 m — 22 groups / 132 seats', mat:'Old grey interlock with two red lines, timber walls',
       body:'22 groups in three rows, 1.15 m aisles. Every middle group faces the screen — no back-to-back seating.'},
      {id:'screen', name:'Screen', tag:'Outer hall',
       size:'On the north end wall', mat:'Dark timber, black steel',
       body:'The screen hangs on the end wall, with every middle group turned toward it. The black steel trusses carry the LED profiles.'},
      {id:'bar', name:'Bar & décor', tag:'Outer hall',
       size:'3.20 × 0.75 m', mat:'Timber, brass, cream ceramic',
       body:'A small décor bar on the east wall beside the door between the halls, carrying antiques and display shisha, with its own power point.'},
      {id:'back', name:'Back entrance', tag:'Outer hall',
       size:'1.20 m opening', mat:'Timber',
       body:'The back door in the south wall opens onto the alley beside the place — a service and delivery entrance.'}
    ],
    rulerStop:'Stop'
  }
};
