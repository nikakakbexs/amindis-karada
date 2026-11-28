// სატესტო გარდერობი: მომხმარებელს ერთი ღილაკით ევსება ნივთები ფოტოს გარეშე, რომ ჩაცმულობის შერჩევა გატესტოს.
// ნივთები ინახება source = 'sample'-ით, ასე რომ ერთად წაიშლება. შერეულია ბრენდები, ტიპები, ფერები და სტილები.
const S = (brand, name, category, subtype, colors, warmth, style, material, waterproof = false) =>
  ({ brand, name, category, subtype, colors, warmth, style, material, waterproof });

export const SAMPLE_ITEMS = [
  // ზედა
  S('Uniqlo', 'თეთრი მაისური', 'top', 't-shirt', ['white'], 1, 'casual', 'ბამბა'),
  S('H&M', 'ვარდისფერი მაისური', 'top', 't-shirt', ['pink'], 1, 'casual', 'ბამბა'),
  S('Giordano', 'ზოლიანი მაისური', 'top', 't-shirt', ['navy', 'white'], 1, 'casual', 'ბამბა'),
  S('Lacoste', 'მწვანე პოლო', 'top', 'polo', ['green'], 2, 'smart', 'ბამბის პიკე'),
  S('Ralph Lauren', 'ცისფერი ოქსფორდის პერანგი', 'top', 'shirt', ['lightblue'], 2, 'smart', 'ბამბა'),
  S('Massimo Dutti', 'თეთრი კლასიკური პერანგი', 'top', 'shirt', ['white'], 2, 'formal', 'ბამბა'),
  S('Zara', 'ბეჟი სელის პერანგი', 'top', 'linen shirt', ['beige'], 1, 'casual', 'სელი'),
  S('LC Waikiki', 'შავ-წითელი ფლანელის პერანგი', 'top', 'flannel shirt', ['red', 'black'], 3, 'casual', 'ბამბის ფლანელი'),
  S('Nike', 'იისფერი ჰუდი', 'top', 'hoodie', ['purple'], 3, 'sport', 'ბამბა, პოლიესტერი'),
  S("Colin's", 'მუქი ლურჯი სვიტშოტი', 'top', 'sweatshirt', ['navy'], 3, 'casual', 'ბამბა'),
  S('Mango', 'ბორდოსფერი ქსოვილი სვიტერი', 'top', 'sweater', ['burgundy'], 4, 'smart', 'მატყლი'),
  S('Tommy Hilfiger', 'კრემისფერი ბოთლისყელა', 'top', 'turtleneck', ['beige'], 4, 'smart', 'მერინოს მატყლი'),
  S('Adidas', 'ნარინჯისფერი სპორტული მაისური', 'top', 'sport t-shirt', ['orange'], 1, 'sport', 'პოლიესტერი'),
  // ქვედა
  S("Levi's", 'ლურჯი ჯინსი 501', 'bottom', 'jeans', ['blue'], 3, 'casual', 'დენიმი'),
  S('Pull&Bear', 'შავი ვიწრო ჯინსი', 'bottom', 'jeans', ['black'], 3, 'casual', 'დენიმი'),
  S('Massimo Dutti', 'ბეჟი ჩინოსი', 'bottom', 'chinos', ['beige'], 2, 'smart', 'ბამბა'),
  S('Zara', 'ნაცრისფერი კლასიკური შარვალი', 'bottom', 'trousers', ['gray'], 3, 'formal', 'მატყლის ნარევი'),
  S('Koton', 'ხაკისფერი კარგო შარვალი', 'bottom', 'cargo pants', ['olive'], 3, 'casual', 'ბამბა'),
  S('Adidas', 'შავი სპორტული შარვალი', 'bottom', 'joggers', ['black'], 3, 'sport', 'ბამბა'),
  S('DeFacto', 'ლურჯი ჯინსის შორტი', 'bottom', 'shorts', ['blue'], 1, 'casual', 'დენიმი'),
  S('Bershka', 'თეთრი სელის შორტი', 'bottom', 'shorts', ['white'], 1, 'casual', 'სელი'),
  S('H&M', 'შავი პლისირებული ქვედაბოლო', 'bottom', 'skirt', ['black'], 2, 'smart', 'პოლიესტერი'),
  // კაბა
  S('Mango', 'ყვავილებიანი ზაფხულის კაბა', 'dress', 'summer dress', ['multicolor'], 1, 'casual', 'ვისკოზა'),
  S('Zara', 'შავი მიდი კაბა', 'dress', 'midi dress', ['black'], 2, 'formal', 'პოლიესტერი'),
  // გარე
  S("Levi's", 'ჯინსის ქურთუკი', 'outer', 'denim jacket', ['blue'], 3, 'casual', 'დენიმი'),
  S('Columbia', 'შავი ქარსაცავი', 'outer', 'windbreaker', ['black'], 2, 'sport', 'ნეილონი', true),
  S('Mango', 'ბეჟი ტრენჩი', 'outer', 'trench coat', ['beige'], 3, 'smart', 'ბამბა', true),
  S('Massimo Dutti', 'მუქი ლურჯი ბლეიზერი', 'outer', 'blazer', ['navy'], 3, 'formal', 'მატყლის ნარევი'),
  S('Zara', 'ნაცრისფერი პალტო', 'outer', 'wool coat', ['gray'], 4, 'smart', 'მატყლი'),
  S('The North Face', 'შავი ზამთრის ქურთუკი', 'outer', 'puffer jacket', ['black'], 5, 'casual', 'ბუმბული', true),
  S('Pull&Bear', 'ყავისფერი ტყავის ქურთუკი', 'outer', 'leather jacket', ['brown'], 3, 'casual', 'ხელოვნური ტყავი'),
  S('Uniqlo', 'მსუბუქი ბუმბულის ჟილეტი', 'outer', 'vest', ['olive'], 3, 'casual', 'ბუმბული'),
  // ფეხსაცმელი
  S('Adidas', 'თეთრი Stan Smith', 'shoes', 'sneakers', ['white', 'green'], 2, 'casual', 'ტყავი'),
  S('Nike', 'შავი სირბილის ფეხსაცმელი', 'shoes', 'running shoes', ['black'], 2, 'sport', 'ბადე'),
  S('New Balance', 'მუქი ლურჯი 574', 'shoes', 'sneakers', ['navy'], 2, 'casual', 'ზამში, ბადე'),
  S('Converse', 'თეთრი კედები', 'shoes', 'canvas sneakers', ['white'], 1, 'casual', 'ბრეზენტი'),
  S('Massimo Dutti', 'ყავისფერი ლოფერები', 'shoes', 'loafers', ['brown'], 2, 'formal', 'ტყავი'),
  S('Dr. Martens', 'შავი ჩექმა', 'shoes', 'boots', ['black'], 4, 'casual', 'ტყავი', true),
  S('Timberland', 'ყვითელი ჩექმა', 'shoes', 'boots', ['yellow'], 4, 'casual', 'ნუბუკი', true),
  S('Birkenstock', 'სანდლები', 'shoes', 'sandals', ['brown'], 1, 'casual', 'ტყავი'),
  // აქსესუარი
  S('Zara', 'წითელი შარფი', 'accessory', 'scarf', ['red'], 4, 'casual', 'მატყლი'),
  S('The North Face', 'შავი ქუდი', 'accessory', 'beanie', ['black'], 4, 'casual', 'აკრილი'),
  S('New Era', 'ლურჯი კეპი', 'accessory', 'cap', ['navy'], 1, 'sport', 'ბამბა'),
  S('Ray-Ban', 'მზის სათვალე', 'accessory', 'sunglasses', ['black'], 1, 'casual', 'პლასტმასი'),
];
