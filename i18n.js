// The person picks a language on first open; the interface is then shown in it. Numbers stay as they are ('#').
(() => {
  const LANGS = [['en', 'English'], ['ur', 'اردو'], ['hi', 'हिन्दी'], ['ar', 'العربية'], ['ru', 'Русский'], ['es', 'Español']];
  // The rest come from Google's translator built into the Android app (ML Kit).
  const MORE = 'af:Afrikaans|sq:Shqip|be:Беларуская|bn:বাংলা|bg:Български|ca:Català|zh:中文|hr:Hrvatski|cs:Čeština|da:Dansk|nl:Nederlands|eo:Esperanto|et:Eesti|fi:Suomi|fr:Français|gl:Galego|ka:ქართული|de:Deutsch|el:Ελληνικά|gu:ગુજરાતી|ht:Kreyòl Ayisyen|he:עברית|hu:Magyar|is:Íslenska|id:Bahasa Indonesia|ga:Gaeilge|it:Italiano|ja:日本語|kn:ಕನ್ನಡ|ko:한국어|lv:Latviešu|lt:Lietuvių|mk:Македонски|ms:Bahasa Melayu|mt:Malti|mr:मराठी|no:Norsk|fa:فارسی|pl:Polski|pt:Português|ro:Română|sk:Slovenčina|sl:Slovenščina|sw:Kiswahili|sv:Svenska|tl:Tagalog|ta:தமிழ்|te:తెలుగు|th:ไทย|tr:Türkçe|uk:Українська|vi:Tiếng Việt|cy:Cymraeg'.split('|').map((x) => x.split(':'));
  const engine = () => (window.Capacitor?.isNativePlatform?.() || window.TEST_ENGINE ? window.Capacitor?.Plugins?.Translation : null);
  const RTL = ['ur', 'ar', 'fa', 'he'];
  // English|Urdu|Hindi|Arabic|Russian|Spanish
  const TABLE = `
My account|میرا اکاؤنٹ|मेरा खाता|حسابي|Мой аккаунт|Mi cuenta
Home|ہوم|होम|الرئيسية|Главная|Inicio
Profile|پروفائل|प्रोफ़ाइल|الملف الشخصي|Профиль|Perfil
Wallet|والٹ|वॉलेट|المحفظة|Кошелёк|Billetera
Install app|ایپ انسٹال کریں|ऐप इंस्टॉल करें|تثبيت التطبيق|Установить|Instalar app
Earn|کمائیں|कमाएँ|اربح|Заработок|Ganar
AirDrop|ایئر ڈراپ|एयरड्रॉप|الإنزال الجوي|Аирдроп|AirDrop
Play & trade|کھیلیں اور ٹریڈ کریں|खेलें और ट्रेड करें|العب وتداول|Игры и торговля|Jugar y operar
Games|گیمز|गेम्स|الألعاب|Игры|Juegos
Live Markets|لائیو مارکیٹ|लाइव बाज़ार|الأسواق المباشرة|Рынки онлайн|Mercados en vivo
Videos & creators|ویڈیوز اور تخلیق کار|वीडियो और क्रिएटर|الفيديوهات والمبدعون|Видео и авторы|Videos y creadores
Discover|ویڈیوز|वीडियो|اكتشف|Видео|Descubrir
Community|کمیونٹی|समुदाय|المجتمع|Сообщество|Comunidad
NFT Studio|NFT اسٹوڈیو|NFT स्टूडियो|استوديو NFT|NFT-студия|Estudio NFT
Marketplace|مارکیٹ پلیس|मार्केटप्लेस|السوق|Маркетплейс|Mercado NFT
Information|معلومات|जानकारी|معلومات|Информация|Información
About|تعارف|परिचय|من نحن|О нас|Acerca de
Roadmap|روڈ میپ|रोडमैप|خارطة الطريق|Дорожная карта|Hoja de ruta
FAQ|عام سوالات|सामान्य प्रश्न|الأسئلة الشائعة|Вопросы|Preguntas
Support|مدد|सहायता|الدعم|Поддержка|Soporte
Coming Soon|جلد آ رہا ہے|जल्द आ रहा है|قريبًا|Скоро|Próximamente
Coming soon|جلد آ رہا ہے|जल्द आ रहा है|قريبًا|Скоро|Próximamente
This part is not open yet.|یہ حصہ ابھی نہیں کھلا۔|यह भाग अभी खुला नहीं है।|هذا القسم لم يفتح بعد.|Этот раздел ещё не открыт.|Esta sección aún no está abierta.
Back to home|ہوم پر واپس|होम पर लौटें|العودة للرئيسية|На главную|Volver al inicio
Language|زبان|भाषा|اللغة|Язык|Idioma
Trade|ٹریڈ|ट्रेड|تداول|Торговля|Operar
Tasks|ٹاسک|टास्क|المهام|Задания|Tareas
Missions|مشن|मिशन|التحديات|Миссии|Misiones
Points|پوائنٹس|पॉइंट|النقاط|Баллы|Puntos
Convert|تبدیل کریں|बदलें|تحويل|Обмен|Canjear
Weekly|ہفتہ وار|साप्ताहिक|أسبوعي|Еженедельный|Semanal
Slots|سلاٹس|स्लॉट|المقاعد|Слоты|Plazas
Campaigns|مہمات|अभियान|الحملات|Кампании|Campañas
Private preview · test data stays on this device|ٹیسٹ ورژن · ڈیٹا اسی فون میں رہتا ہے|परीक्षण संस्करण · डेटा इसी फ़ोन में रहता है|نسخة تجريبية · البيانات تبقى على هذا الجهاز|Тестовая версия · данные на этом устройстве|Versión de prueba · los datos quedan en este dispositivo
Get the app|ایپ حاصل کریں|ऐप पाएँ|احصل على التطبيق|Скачать приложение|Obtén la app
Add it to your home screen|اپنی ہوم اسکرین پر لگائیں|होम स्क्रीन पर जोड़ें|أضفه إلى شاشتك الرئيسية|Добавьте на главный экран|Añádela a tu pantalla
Install|انسٹال|इंस्टॉल|تثبيت|Установить|Instalar
VERIFY YOURSELF|اپنی تصدیق کریں|खुद को सत्यापित करें|وثّق نفسك|ПРОЙТИ ПРОВЕРКУ|VERIFÍCATE
Weekly Airdrop closes in|ہفتہ وار ایئر ڈراپ بند ہوگا|साप्ताहिक एयरड्रॉप बंद होगा|ينتهي الإنزال الأسبوعي خلال|До конца аирдропа|El AirDrop semanal cierra en
Play games|گیم کھیلیں|गेम खेलें|العب|Играть|Jugar
Watch videos|ویڈیو دیکھیں|वीडियो देखें|شاهد الفيديو|Смотреть видео|Ver videos
Earn points|پوائنٹس کمائیں|पॉइंट कमाएँ|اكسب نقاطًا|Заработать баллы|Ganar puntos
Practice trade|مشقی ٹریڈ|अभ्यास ट्रेड|تداول تجريبي|Демо-торговля|Práctica
🔥 Daily reward|🔥 روزانہ انعام|🔥 दैनिक इनाम|🔥 المكافأة اليومية|🔥 Ежедневная награда|🔥 Premio diario
Day #|دن #|दिन #|اليوم #|День #|Día #
Claim today’s reward|آج کا انعام لیں|आज का इनाम लें|احصل على مكافأة اليوم|Получить награду|Reclamar premio de hoy
Claimed today. Come back tomorrow.|آج مل گیا۔ کل دوبارہ آئیں۔|आज मिल गया। कल फिर आएँ।|تم الاستلام. عد غدًا.|Получено. Приходите завтра.|Reclamado. Vuelve mañana.
# points|# پوائنٹس|# पॉइंट|# نقطة|# баллов|# puntos
points|پوائنٹس|पॉइंट|نقطة|баллов|puntos
LIVE PRICES|لائیو قیمتیں|लाइव भाव|الأسعار المباشرة|ЦЕНЫ ОНЛАЙН|PRECIOS EN VIVO
Trade demo →|ڈیمو ٹریڈ →|डेमो ट्रेड →|تداول تجريبي →|Демо →|Operar demo →
STEP BY STEP|قدم بہ قدم|कदम दर कदम|خطوة بخطوة|ШАГ ЗА ШАГОМ|PASO A PASO
Verify Yourself|اپنی تصدیق کریں|खुद को सत्यापित करें|وثّق نفسك|Проверка личности|Verifícate
Connect Tonkeeper|Tonkeeper جوڑیں|Tonkeeper जोड़ें|اربط Tonkeeper|Подключить Tonkeeper|Conectar Tonkeeper
Identity check|شناخت کی جانچ|पहचान जाँच|التحقق من الهوية|Проверка личности|Control de identidad
Unlock slots|سلاٹس کھولیں|स्लॉट खोलें|افتح المقاعد|Открыть слоты|Desbloquear plazas
Weekly Airdrop|ہفتہ وار ایئر ڈراپ|साप्ताहिक एयरड्रॉप|الإنزال الأسبوعي|Еженедельный аирдроп|AirDrop semanal
NOT YET OPEN FOR PAYMENT|ادائیگی ابھی نہیں کھلی|भुगतान अभी शुरू नहीं|الدفع غير متاح بعد|ОПЛАТА ПОКА ЗАКРЫТА|PAGOS AÚN CERRADOS
# slots open|# سلاٹس کھلے|# स्लॉट खुले|# مقاعد مفتوحة|# слотов открыто|# plazas abiertas
View / Join Slot|سلاٹ دیکھیں / شامل ہوں|स्लॉट देखें / जुड़ें|عرض / انضم|Смотреть / вступить|Ver / unirse
THE PLATFORM|پلیٹ فارم|प्लेटफ़ॉर्म|المنصة|ПЛАТФОРМА|LA PLATAFORMA
Follow Us|ہمیں فالو کریں|हमें फ़ॉलो करें|تابعنا|Мы в соцсетях|Síguenos
Link coming soon|لنک جلد آئے گا|लिंक जल्द|الرابط قريبًا|Ссылка скоро|Enlace pronto
Join the community|کمیونٹی میں شامل ہوں|समुदाय से जुड़ें|انضم للمجتمع|Вступить в сообщество|Únete a la comunidad
Tasks Center|ٹاسک سینٹر|टास्क केंद्र|مركز المهام|Центр заданий|Centro de tareas
Point Center|پوائنٹ سینٹر|पॉइंट केंद्र|مركز النقاط|Центр баллов|Centro de puntos
Daily|روزانہ|दैनिक|يومي|Ежедневные|Diarias
Social|سوشل|सोशल|اجتماعي|Соцсети|Sociales
Special campaigns|خاص مہمات|विशेष अभियान|حملات خاصة|Спецкампании|Especiales
Daily check-in|روزانہ حاضری|दैनिक चेक-इन|تسجيل الحضور اليومي|Ежедневная отметка|Registro diario
Daily mission|روزانہ مشن|दैनिक मिशन|مهمة اليوم|Миссия дня|Misión diaria
Daily engagement|روزانہ سرگرمی|दैनिक भागीदारी|المشاركة اليومية|Активность дня|Participación diaria
Complete|مکمل کریں|पूरा करें|أكمل|Выполнить|Completar
Verify|تصدیق|सत्यापित करें|تحقق|Проверить|Verificar
Instant|فوراً|तुरंत|فوري|Сразу|Al instante
Reviewed by the team|ٹیم جانچتی ہے|टीम जाँचती है|يراجعه الفريق|Проверяет команда|Revisado por el equipo
Claim Reward|انعام لیں|इनाम लें|استلم المكافأة|Получить|Reclamar
History|ہسٹری|इतिहास|السجل|История|Historial
Ways to earn|کمانے کے طریقے|कमाने के तरीके|طرق الربح|Как заработать|Formas de ganar
Daily tasks|روزانہ ٹاسک|दैनिक टास्क|المهام اليومية|Ежедневные задания|Tareas diarias
Arcade|آرکیڈ|आर्केड|الأركيد|Аркада|Arcade
Welcome points|خوش آمدید پوائنٹس|स्वागत पॉइंट|نقاط الترحيب|Приветственные баллы|Puntos de bienvenida
Your points|آپ کے پوائنٹس|आपके पॉइंट|نقاطك|Ваши баллы|Tus puntos
Your coins|آپ کے کوائن|आपके कॉइन|عملاتك|Ваши монеты|Tus monedas
Rate|ریٹ|दर|السعر|Курс|Tasa
Points to coins|پوائنٹس سے کوائن|पॉइंट से कॉइन|من النقاط إلى العملات|Баллы в монеты|Puntos a monedas
Points to convert (steps of #)|تبدیل کرنے والے پوائنٹس (# کے حساب سے)|बदलने के पॉइंट (# के गुणज)|النقاط للتحويل (بمضاعفات #)|Баллы для обмена (по #)|Puntos a canjear (de # en #)
You get|آپ کو ملیں گے|आपको मिलेंगे|تحصل على|Вы получите|Recibes
coins|کوائن|कॉइन|عملة|монет|monedas
Convert now|ابھی تبدیل کریں|अभी बदलें|حوّل الآن|Обменять|Canjear ahora
Cash out|پیسے نکالیں|पैसे निकालें|السحب|Вывод|Retirar
Not open yet. Coins have no cash value today.|ابھی نہیں کھلا۔ کوائن کی فی الحال کوئی نقد قیمت نہیں۔|अभी शुरू नहीं। कॉइन का अभी कोई नकद मूल्य नहीं।|غير متاح بعد. لا قيمة نقدية للعملات حاليًا.|Пока закрыто. У монет нет денежной стоимости.|Aún no disponible. Las monedas no tienen valor en efectivo.
⭐ # points · 🪙 # coins|⭐ # پوائنٹس · 🪙 # کوائن|⭐ # पॉइंट · 🪙 # कॉइन|⭐ # نقطة · 🪙 # عملة|⭐ # баллов · 🪙 # монет|⭐ # puntos · 🪙 # monedas
Convert points to coins →|پوائنٹس کو کوائن بنائیں →|पॉइंट को कॉइन में बदलें →|حوّل النقاط إلى عملات →|Обменять баллы →|Canjear puntos →
PLAY TOGETHER|مل کر کھیلیں|साथ खेलें|العبوا معًا|ИГРАЙТЕ ВМЕСТЕ|JUEGA CON OTROS
Board and table games|بورڈ اور ٹیبل گیمز|बोर्ड और टेबल गेम|ألعاب الطاولة|Настольные игры|Juegos de mesa
PLAY · ONLINE|کھیلیں · آن لائن|खेलें · ऑनलाइन|العب · أونلاين|ИГРАТЬ · ОНЛАЙН|JUGAR · ONLINE
PLAY|کھیلیں|खेलें|العب|ИГРАТЬ|JUGAR
Solo games|اکیلے کھیلنے والی گیمز|अकेले खेलने के गेम|ألعاب فردية|Одиночные игры|Juegos en solitario
Challenge games|چیلنج گیمز|चुनौती गेम|ألعاب التحدي|Игры-испытания|Juegos de reto
🤖 Play the computer|🤖 کمپیوٹر سے کھیلیں|🤖 कंप्यूटर से खेलें|🤖 العب ضد الحاسوب|🤖 Против компьютера|🤖 Contra el ordenador
👥 Two players, one phone|👥 دو کھلاڑی، ایک فون|👥 दो खिलाड़ी, एक फ़ोन|👥 لاعبان على هاتف واحد|👥 Вдвоём на одном телефоне|👥 Dos en un teléfono
🌐 Play online · win points|🌐 آن لائن کھیلیں · پوائنٹس جیتیں|🌐 ऑनलाइन खेलें · पॉइंट जीतें|🌐 العب أونلاين · اربح نقاطًا|🌐 Онлайн · выиграйте баллы|🌐 Online · gana puntos
Entry # points · beat the computer to win #|فیس # پوائنٹس · کمپیوٹر کو ہرا کر # جیتیں|प्रवेश # पॉइंट · कंप्यूटर को हराकर # जीतें|الدخول # نقطة · اهزم الحاسوب لتربح #|Вход # · победите и получите #|Entrada # puntos · gana # al ordenador
⚡ Find an opponent|⚡ مخالف تلاش کریں|⚡ प्रतिद्वंदी खोजें|⚡ ابحث عن خصم|⚡ Найти соперника|⚡ Buscar rival
👥 Invite a friend (room code)|👥 دوست کو بلائیں (روم کوڈ)|👥 दोस्त को बुलाएँ (रूम कोड)|👥 ادعُ صديقًا (رمز الغرفة)|👥 Пригласить друга (код)|👥 Invitar amigo (código)
Join|شامل ہوں|जुड़ें|انضم|Войти|Unirse
← Back|← واپس|← वापस|← رجوع|← Назад|← Volver
New match|نیا میچ|नया मैच|مباراة جديدة|Новый матч|Nueva partida
Change mode|موڈ بدلیں|मोड बदलें|غيّر الوضع|Сменить режим|Cambiar modo
DEMO TRADING|ڈیمو ٹریڈنگ|डेमो ट्रेडिंग|تداول تجريبي|ДЕМО-ТОРГОВЛЯ|TRADING DEMO
SELL|بیچیں|बेचें|بيع|ПРОДАТЬ|VENDER
BUY|خریدیں|खरीदें|شراء|КУПИТЬ|COMPRAR
Lots|لاٹ|लॉट|اللوتات|Лоты|Lotes
Stop loss, take profit, pending order|اسٹاپ لاس، ٹیک پرافٹ، پینڈنگ آرڈر|स्टॉप लॉस, टेक प्रॉफिट, पेंडिंग ऑर्डर|وقف الخسارة وجني الربح والأوامر المعلقة|Стоп-лосс, тейк-профит, отложенный ордер|Stop loss, take profit, orden pendiente
Stop loss|اسٹاپ لاس|स्टॉप लॉस|وقف الخسارة|Стоп-лосс|Stop loss
Take profit|ٹیک پرافٹ|टेक प्रॉफिट|جني الربح|Тейк-профит|Take profit
Pending price|پینڈنگ قیمت|पेंडिंग भाव|سعر الأمر المعلق|Цена ордера|Precio pendiente
Leverage|لیوریج|लीवरेज|الرافعة|Плечо|Apalancamiento
Balance|بیلنس|बैलेंस|الرصيد|Баланс|Saldo
Equity|ایکویٹی|इक्विटी|حقوق الملكية|Средства|Patrimonio
Profit|منافع|मुनाफ़ा|الربح|Прибыль|Beneficio
Margin|مارجن|मार्जिन|الهامش|Маржа|Margen
Free margin|فری مارجن|फ्री मार्जिन|الهامش الحر|Свободная маржа|Margen libre
Margin level|مارجن لیول|मार्जिन स्तर|مستوى الهامش|Уровень маржи|Nivel de margen
🎁 Claim $# demo|🎁 $# ڈیمو لیں|🎁 $# डेमो लें|🎁 احصل على $# تجريبي|🎁 Получить $# демо|🎁 Reclamar $# demo
Practice money only. It cannot be withdrawn and has no cash value.|صرف مشقی رقم ہے۔ نکالی نہیں جا سکتی اور اس کی کوئی نقد قیمت نہیں۔|केवल अभ्यास राशि। निकाली नहीं जा सकती, कोई नकद मूल्य नहीं।|أموال تدريبية فقط، لا تُسحب ولا قيمة نقدية لها.|Учебные деньги: не выводятся и не имеют стоимости.|Solo dinero de práctica. No se retira ni tiene valor.
No open trades.|کوئی کھلی ٹریڈ نہیں۔|कोई खुला ट्रेड नहीं।|لا صفقات مفتوحة.|Нет открытых сделок.|No hay operaciones abiertas.
Forex & metals|فاریکس اور میٹل|फ़ॉरेक्स और धातु|العملات والمعادن|Форекс и металлы|Forex y metales
Crypto|کرپٹو|क्रिप्टो|العملات الرقمية|Крипто|Cripto
Symbol|نام|प्रतीक|الرمز|Символ|Símbolo
Not connected|جڑا نہیں|जुड़ा नहीं|غير متصل|Не подключён|No conectada
Connect a test wallet|ٹیسٹ والٹ جوڑیں|टेस्ट वॉलेट जोड़ें|اربط محفظة تجريبية|Тестовый кошелёк|Conectar billetera de prueba
THREE STEPS|تین قدم|तीन कदम|ثلاث خطوات|ТРИ ШАГА|TRES PASOS
How connecting works|کنیکٹ کیسے ہوتا ہے|कनेक्ट कैसे होता है|كيف يتم الربط|Как подключить|Cómo conectar
Protect your wallet|اپنا والٹ محفوظ رکھیں|अपना वॉलेट सुरक्षित रखें|احمِ محفظتك|Защитите кошелёк|Protege tu billetera
No transactions yet.|ابھی کوئی لین دین نہیں۔|अभी कोई लेन-देन नहीं।|لا معاملات بعد.|Операций пока нет.|Sin transacciones.
Like|لائک|लाइक|إعجاب|Нравится|Me gusta
Share|شیئر|शेयर|مشاركة|Поделиться|Compartir
Welcome to Real Airdrop Intelligence|ریئل ایئر ڈراپ انٹیلیجنس میں خوش آمدید|रियल एयरड्रॉप इंटेलिजेंस में स्वागत|مرحبًا بك في Real Airdrop Intelligence|Добро пожаловать|Bienvenido a Real Airdrop Intelligence
How points work|پوائنٹس کیسے کام کرتے ہیں|पॉइंट कैसे काम करते हैं|كيف تعمل النقاط|Как работают баллы|Cómo funcionan los puntos
Play together|مل کر کھیلیں|साथ खेलें|العبوا معًا|Играйте вместе|Jueguen juntos
Practice trading|مشقی ٹریڈنگ|अभ्यास ट्रेडिंग|التداول التدريبي|Учебная торговля|Trading de práctica
Watch to the end: +# points|آخر تک دیکھیں: +# پوائنٹس|अंत तक देखें: +# पॉइंट|شاهد للنهاية: +# نقاط|Досмотрите: +# баллов|Mira hasta el final: +# puntos
✓ Reward collected today|✓ آج کا انعام مل گیا|✓ आज का इनाम मिल गया|✓ تم استلام مكافأة اليوم|✓ Награда получена|✓ Premio cobrado hoy
Notifications|نوٹیفیکیشن|सूचनाएँ|الإشعارات|Уведомления|Notificaciones
Overview|خلاصہ|सारांश|نظرة عامة|Обзор|Resumen
Referrals|ریفرل|रेफ़रल|الإحالات|Рефералы|Referidos
Settings|سیٹنگز|सेटिंग्स|الإعدادات|Настройки|Ajustes
Badges|بیجز|बैज|الشارات|Значки|Insignias
+# points|+# پوائنٹس|+# पॉइंट|+# نقطة|+# баллов|+# puntos
An international Web3 community built around verified participation, published rules and records you can check.|ایک بین الاقوامی Web3 کمیونٹی جو تصدیق شدہ شرکت، واضح قواعد اور جانچے جا سکنے والے ریکارڈ پر قائم ہے۔|सत्यापित भागीदारी, प्रकाशित नियमों और जाँचे जा सकने वाले रिकॉर्ड पर बना अंतरराष्ट्रीय Web3 समुदाय।|مجتمع Web3 دولي قائم على المشاركة الموثقة والقواعد المنشورة والسجلات القابلة للتحقق.|Международное Web3-сообщество: проверенное участие, открытые правила и проверяемые записи.|Comunidad Web3 internacional basada en participación verificada, reglas publicadas y registros comprobables.
DAILY PROGRESS|آج کی پیش رفت|आज की प्रगति|تقدم اليوم|ПРОГРЕСС ДНЯ|PROGRESO DIARIO
today|آج|आज|اليوم|сегодня|hoy
Keep your streak moving.|اپنا سلسلہ جاری رکھیں۔|अपना सिलसिला जारी रखें।|حافظ على استمرارك.|Не прерывайте серию.|Mantén tu racha.
Points are counted only after a task is verified.|ٹاسک کی تصدیق کے بعد ہی پوائنٹس ملتے ہیں۔|टास्क सत्यापित होने पर ही पॉइंट जुड़ते हैं।|تُحتسب النقاط بعد التحقق من المهمة.|Баллы начисляются после проверки.|Los puntos cuentan tras verificar la tarea.
SMALL ACTIONS, REFRESHED EACH DAY.|چھوٹے کام، روز نئے۔|छोटे काम, हर दिन नए।|مهام صغيرة تتجدد يوميًا.|Небольшие дела каждый день.|Pequeñas acciones, cada día.
Small actions, refreshed each day.|چھوٹے کام، روز نئے۔|छोटे काम, हर दिन नए।|مهام صغيرة تتجدد يوميًا.|Небольшие дела каждый день.|Pequeñas acciones, cada día.
Today’s rhythm|آج کے کام|आज के काम|مهام اليوم|Задания на сегодня|Tareas de hoy
pts|پوائنٹس|पॉइंट|نقطة|балл.|pts
Check in once each day.|دن میں ایک بار حاضری لگائیں۔|दिन में एक बार चेक-इन करें।|سجّل حضورك مرة يوميًا.|Отмечайтесь раз в день.|Regístrate una vez al día.
Complete the mission announced by the team and submit your proof.|ٹیم کا دیا ہوا مشن مکمل کر کے ثبوت بھیجیں۔|टीम का मिशन पूरा करके सबूत भेजें।|أكمل المهمة المعلنة وأرسل الإثبات.|Выполните миссию и отправьте подтверждение.|Completa la misión y envía la prueba.
Take part in today’s community discussion and submit your message link.|آج کی کمیونٹی گفتگو میں حصہ لیں اور پیغام کا لنک بھیجیں۔|आज की चर्चा में भाग लें और संदेश का लिंक भेजें।|شارك في نقاش اليوم وأرسل رابط رسالتك.|Участвуйте в обсуждении и отправьте ссылку.|Participa en el debate y envía el enlace.
Points are not money. They have no cash value. You can convert them to in-app coins.|پوائنٹس پیسے نہیں اور ان کی کوئی نقد قیمت نہیں۔ آپ انہیں ایپ کے کوائن میں بدل سکتے ہیں۔|पॉइंट पैसे नहीं हैं, इनका नकद मूल्य नहीं। इन्हें ऐप कॉइन में बदल सकते हैं।|النقاط ليست مالًا ولا قيمة نقدية لها. يمكنك تحويلها إلى عملات داخل التطبيق.|Баллы — не деньги. Их можно обменять на монеты приложения.|Los puntos no son dinero. Puedes canjearlos por monedas de la app.
You need at least # points. Earn them from tasks and games.|کم از کم # پوائنٹس چاہئیں۔ ٹاسک اور گیمز سے کمائیں۔|कम से कम # पॉइंट चाहिए। टास्क और गेम से कमाएँ।|تحتاج # نقطة على الأقل من المهام والألعاب.|Нужно минимум # баллов.|Necesitas al menos # puntos.
Invite a friend|دوست کو دعوت دیں|दोस्त को बुलाएँ|ادعُ صديقًا|Пригласить друга|Invita a un amigo
`;
  const read = () => { try { return localStorage.getItem('airdrop-lang'); } catch { return null; } };
  const choose = (code) => { try { localStorage.setItem('airdrop-lang', code); } catch { /* private mode */ } location.reload(); };
  const saved = read(), col = LANGS.findIndex(([c]) => c === saved);
  const ALL = [...LANGS, ...MORE], current = ALL.find(([c]) => c === saved) || ALL[0];

  function picker() {
    if (document.querySelector('.langpick')) return;
    const box = document.createElement('div'); box.className = 'langpick'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Language'); box.setAttribute('translate', 'no');
    const list = engine() ? ALL : LANGS;
    box.innerHTML = `<div><img src="img/emblem.png" alt=""><h2>Choose your language</h2><input type="search" placeholder="Search · تلاش · खोज" aria-label="Search language">${list.map(([c, n]) => `<button type="button" class="btn ${c === saved ? 'pri' : ''}" data-lang="${c}" data-name="${n.toLowerCase()} ${c}">${n}</button>`).join('')}<small>${engine() ? 'Translations by Google. A new language downloads about 30 MB once, over Wi-Fi.' : 'More languages are available in the Android app.'}</small></div>`;
    box.addEventListener('input', (e) => { const q = e.target.value.trim().toLowerCase(); box.querySelectorAll('[data-lang]').forEach((b) => (b.hidden = !b.dataset.name.includes(q))); });
    box.addEventListener('click', (e) => { const b = e.target.closest('[data-lang]'); if (b) choose(b.dataset.lang); });
    document.body.append(box);
  }
  window.pickLanguage = picker;

  // A way back to the picker from the menu.
  const side = document.getElementById('side');
  new MutationObserver(() => {
    if (side.querySelector('.langbtn') || !side.querySelector('nav')) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn langbtn'; b.innerHTML = `<span>🌐</span> <span>Language</span> <b translate="no">${current[1]}</b>`;
    b.onclick = picker; side.querySelector('nav').before(b);
  }).observe(side, { childList: true });

  if (saved && saved !== 'en') start(saved);
  else if (!saved && (!navigator.webdriver || window.SHOW_LANG)) picker();

  function start(lang) {
    const map = new Map(), tr = engine();
    if (col > 0) for (const line of TABLE.trim().split('\n')) { const p = line.split('|'); map.set(p[0], p[col]); }
    if (!map.size && !tr) return;
    const skip = '[translate=no], script, style, textarea';
    let cache = {}; try { cache = JSON.parse(localStorage.getItem('airdrop-tr-' + lang)) || {}; } catch { /* rebuilt */ }
    const waiting = new Map(); let busy = false, saving = 0;
    const note = (text) => { let n = document.getElementById('trnote'); if (!text) return n?.remove(); if (!n) { n = document.createElement('div'); n.id = 'trnote'; n.setAttribute('translate', 'no'); n.setAttribute('role', 'status'); document.body.append(n); } n.textContent = text; };
    const store = () => { clearTimeout(saving); saving = setTimeout(() => { const keys = Object.keys(cache); for (const k of keys.slice(0, Math.max(0, keys.length - 1500))) delete cache[k]; try { localStorage.setItem('airdrop-tr-' + lang, JSON.stringify(cache)); } catch { /* full */ } }, 500); };
    const wrap = (data, out) => data.match(/^\s*/)[0] + out + data.match(/\s*$/)[0];
    const mine = new WeakMap();
    const apply = (n, out) => { n.data = wrap(n.data, out); mine.set(n, n.data); };
    // Anything the hand-written table does not cover goes to the on-device translator, one piece at a time.
    async function work() {
      if (busy) return; busy = true;
      if (!cache.__ready) {
        note('Downloading language (about 30 MB, Wi-Fi needed)…');
        try { await tr.downloadModel({ language: 'en' }); await tr.downloadModel({ language: lang }); cache.__ready = 1; store(); note(''); }
        catch { note('Language download failed. Connect to Wi-Fi and reopen the app.'); busy = false; return; }
      }
      while (waiting.size) {
        const [key, nodes] = waiting.entries().next().value; waiting.delete(key);
        try { cache[key] = (await tr.translate({ text: key, sourceLanguage: 'en', targetLanguage: lang })).text; store(); } catch { continue; }
        for (const n of nodes) if (n.isConnected && n.data.replace(/\s+/g, ' ').trim() === key) apply(n, cache[key]);
      }
      busy = false;
    }
    const one = (n) => {
      if (mine.get(n) === n.data || n.parentElement?.closest(skip)) return;
      const key = n.data.replace(/\s+/g, ' ').trim(); if (!key) return;
      const nums = []; const hit = map.get(key.replace(/\d[\d,.]*/g, (x) => { nums.push(x); return '#'; })) ?? map.get(key);
      if (hit !== undefined) { let i = 0; return apply(n, hit.replace(/#/g, (m) => nums[i++] ?? m)); }
      if (!tr || !/[A-Za-z]{3}/.test(key) || /^[A-Z]{2,6}(\/[A-Z]{3,4})?$/.test(key)) return; // symbols such as BTC stay
      if (cache[key]) return apply(n, cache[key]);
      if (!waiting.has(key)) waiting.set(key, new Set()); waiting.get(key).add(n); work();
    };
    const node = (n) => { if (n.nodeType === 3) return one(n); if (n.nodeType === 1) { const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT); let t; while ((t = w.nextNode())) one(t); } };
    document.documentElement.lang = lang;
    if (RTL.includes(lang)) document.documentElement.classList.add('rtl');
    new MutationObserver((list) => { for (const m of list) { if (m.type === 'characterData') node(m.target); else m.addedNodes.forEach(node); } }).observe(document.body, { childList: true, subtree: true, characterData: true });
    node(document.body);
  }
})();
