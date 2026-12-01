/* idiomaster 내장 학습 데이터 — 스페인어(모국어: 한국어) · 수준별
   외부 파일 data/es_A1.json 등이 없을 때 대신 쓰는 기본 데이터예요. index.html에서 app.js보다 먼저 불러와요. */
const LEVELS=[["A1","입문","만 3~5세","인사, 숫자, 물건 이름처럼 아주 기본적인 말"],["A2","초급","만 6~8세","가족, 쇼핑, 일상 이야기를 짧게 나누는 수준"],["B1","중급","만 9~12세","경험과 계획을 말하고 의견을 간단히 표현"],["B2","중상급","만 13~15세","복잡한 글을 이해하고 자연스럽게 토론"],["C1","고급","만 16~18세 (고등학생)","학업·업무에서도 막힘없이 유창하게 표현"],["C2","최상급","교양 있는 성인 (대졸 원어민)","거의 모든 말을 미묘한 뉘앙스까지 이해"]];
const ES_WORDS={
 A1:[["hola","안녕"],["gracias","고마워요"],["agua","물"],["casa","집"],["amigo","친구"],["comida","음식"],["hoy","오늘"],["perro","개"]],
 A2:[["mercado","시장"],["escuela","학교"],["tren","기차"],["ayuda","도움"],["viaje","여행"],["cumpleaños","생일"],["vecino","이웃"],["llave","열쇠"]],
 B1:[["éxito","성공"],["costumbre","습관"],["plazo","기한"],["esfuerzo","노력"],["recuerdo","기억"],["ambiente","분위기"],["mejorar","개선하다"],["aprovechar","활용하다"]],
 B2:[["desarrollo","발전"],["comportamiento","행동"],["alcanzar","달성하다"],["ventaja","장점"],["rendimiento","성과"],["sostenible","지속 가능한"],["desafío","도전 과제"],["incertidumbre","불확실성"]],
 C1:[["ineludible","피할 수 없는"],["desdeñar","경시하다"],["paulatino","점진적인"],["desempeñar","수행하다"],["sesgo","편향"],["subyacente","근본적인"],["matizar","세밀하게 구분하다"],["entorno","환경"]],
 C2:[["efímero","덧없는"],["soslayar","회피하다"],["vehemente","격렬한"],["ubicuo","어디에나 있는"],["acérrimo","열렬한"],["sosiego","평온"],["tenaz","끈질긴"],["recóndito","외진"]]};
const ES_FILL={
 A1:[["Yo ___ agua.","quiero",["quieres","quiere","queremos"],"나는 물을 원해요."],["Ella ___ una manzana.","come",["como","comes","comen"],"그녀는 사과를 먹어요."],["¿Dónde ___ el baño?","está",["estás","están","estoy"],"화장실이 어디예요?"]],
 A2:[["Ayer yo ___ al mercado.","fui",["voy","vaya","ir"],"어제 나는 시장에 갔어요."],["Mi hermana ___ más alta que yo.","es",["soy","son","somos"],"내 여동생은 나보다 키가 커요."],["Me ___ viajar en tren.","gusta",["gustan","gusto","gustas"],"나는 기차 여행을 좋아해요."]],
 B1:[["Si tuviera tiempo, ___ más.","viajaría",["viajo","viajé","viajaré"],"시간이 있다면 더 여행할 텐데."],["Espero que ___ pronto.","vengas",["vienes","vendrás","venir"],"네가 빨리 오길 바라."],["Llevo dos años ___ español.","estudiando",["estudio","estudiar","estudié"],"스페인어를 공부한 지 2년 됐어요."]],
 B2:[["Ojalá ___ más tiempo.","tuviera",["tengo","tendré","tuve"],"시간이 더 있으면 좋을 텐데."],["No creo que ___ razón.","tenga",["tiene","tendrá","tener"],"그가 맞다고 생각하지 않아요."],["Lo hice para que ___ contento.","estuvieras",["estás","estarás","estar"],"네가 기뻐하도록 그렇게 했어."]],
 C1:[["Habría ido si me ___ avisado.","hubieran",["habían","habrían","han"],"알려줬다면 갔을 텐데."],["Sea como ___, tenemos que decidir hoy.","fuere",["es","fue","será"],"어쨌든 오늘 결정해야 해요."],["No es que no ___ interesado, sino que no puedo.","esté",["está","estaba","estará"],"관심이 없는 게 아니라 할 수 없는 거예요."]],
 C2:[["De haberlo ___, habría actuado distinto.","sabido",["saber","sepa","sabiendo"],"알았더라면 다르게 행동했을 거예요."],["Por mucho que ___, no lo conseguirá.","insista",["insiste","insistirá","insistió"],"아무리 고집해도 그는 해내지 못할 거예요."],["Dondequiera que ___, te recordaré.","vaya",["voy","iré","ir"],"어디를 가든 너를 기억할 거야."]]};
const ES_ORDER={
 A1:[["Me gusta la comida coreana.","나는 한국 음식을 좋아해요."],["¿Cómo te llamas?","이름이 뭐예요?"]],
 A2:[["Mi hermana vive en Seúl.","내 여동생은 서울에 살아요."],["Voy a la escuela en tren.","나는 기차로 학교에 가요."]],
 B1:[["Llevo dos años estudiando español.","스페인어를 공부한 지 2년 됐어요."],["No he terminado la tarea todavía.","나는 아직 숙제를 끝내지 못했어요."]],
 B2:[["Si hubiera sabido, habría venido antes.","알았더라면 더 일찍 왔을 거예요."],["Hay que aprovechar cada oportunidad que aparece.","나타나는 모든 기회를 활용해야 해요."]],
 C1:[["Cabe destacar que los resultados han sido muy alentadores.","결과가 매우 고무적이었다는 점을 짚어 둘 만해요."],["No me cabe duda de que lo conseguirás.","네가 해낼 거라는 데 의심이 없어."]],
 C2:[["Por más que lo intentó, no logró esquivar las consecuencias.","아무리 노력해도 그는 결과를 피하지 못했어요."],["Lejos de resolverse, el conflicto no ha hecho sino agravarse.","해결되기는커녕 갈등은 악화될 뿐이에요."]]};


/* 추가 콘텐츠 (수준별로 기존 문제에 이어 붙임) */
const ES_WORDSX={
 A1:[["gato","고양이"],["leche","우유"],["pan","빵"],["mesa","탁자"],["libro","책"],["madre","어머니"],["padre","아버지"],["niño","아이"],["rojo","빨간"],["grande","큰"],["pequeño","작은"],["uno","하나"],["dos","둘"],["adiós","안녕히 가세요"],["sí","네"],["bueno","좋은"]],
 A2:[["ciudad","도시"],["calle","거리"],["médico","의사"],["ropa","옷"],["zapatos","신발"],["tienda","가게"],["cocina","부엌"],["ventana","창문"],["lluvia","비"],["dinero","돈"],["trabajo","일"],["semana","주"],["cerca","가까이"],["lejos","멀리"],["caro","비싼"],["barato","값싼"]],
 B1:[["sentimiento","감정"],["vergüenza","부끄러움"],["confianza","신뢰"],["empresa","회사"],["empleo","일자리"],["resultado","결과"],["razón","이유"],["intentar","시도하다"],["conseguir","얻다"],["cambiar","바꾸다"],["convencer","설득하다"],["ahorrar","저축하다"],["extrañar","그리워하다"],["mudarse","이사하다"],["disfrutar","즐기다"],["crecer","자라다"]],
 B2:[["herramienta","도구"],["propuesta","제안"],["requisito","요건"],["tendencia","추세"],["cumplir","이행하다"],["evaluar","평가하다"],["enfrentar","맞서다"],["advertir","경고하다"],["mantener","유지하다"],["disminuir","감소하다"],["impulsar","추진하다"],["además","게다가"],["eficaz","효과적인"],["fiable","믿을 만한"],["habilidad","능력"],["plantear","제기하다"]],
 C1:[["menoscabar","손상시키다"],["vislumbrar","어렴풋이 보다"],["acarrear","초래하다"],["paliar","완화하다"],["contundente","단호한"],["tergiversar","왜곡하다"],["enmendar","바로잡다"],["acuciante","시급한"],["anhelo","열망"],["desenlace","결말"],["arraigado","뿌리 깊은"],["mermar","줄어들다"],["estipular","규정하다"],["ambiguo","모호한"],["fehaciente","명백한"],["vaivén","기복"]],
 C2:[["inefable","말로 표현할 수 없는"],["abnegado","헌신적인"],["desasosiego","불안"],["ahínco","열의"],["sempiterno","영원한"],["mordaz","신랄한"],["perspicaz","통찰력 있는"],["parsimonioso","느긋한"],["estoico","금욕적인"],["vilipendiar","비방하다"],["denodado","불굴의"],["aciago","불운한"],["insondable","헤아릴 수 없는"],["quimera","헛된 꿈"],["lúcido","맑은 정신의"],["enigmático","수수께끼 같은"]]};
const ES_FILLX={
 A1:[["Tú ___ mi amigo.","eres",["soy","es","somos"],"너는 내 친구야."],["Nosotros ___ en casa.","estamos",["estoy","están","estás"],"우리는 집에 있어요."]],
 A2:[["Ellos ___ al mercado todos los días.","van",["voy","vas","vamos"],"그들은 매일 시장에 가요."],["Ayer ella ___ una película.","vio",["ve","ver","veo"],"어제 그녀는 영화를 봤어요."]],
 B1:[["Mañana ___ a mi abuela.","visitaré",["visité","visitaba","visitando"],"내일 할머니를 방문할 거예요."],["Me alegra que ___ aquí.","estés",["estás","estarás","estar"],"네가 여기 있어서 기뻐."]],
 B2:[["Es importante que ___ a tiempo.","lleguemos",["llegamos","llegaremos","llegar"],"제시간에 도착하는 게 중요해요."],["Si ___ más, aprobarías.","estudiaras",["estudiarías","estudiaste","estudiarás"],"더 공부하면 합격할 텐데."]],
 C1:[["Dudo que ___ capaz de hacerlo.","sea",["es","será","fue"],"그가 그걸 할 수 있을지 의심스러워요."],["Con tal de que ___ a tiempo, no hay problema.","llegues",["llegas","llegarás","llegaste"],"제시간에 오기만 하면 문제없어요."]],
 C2:[["Ojalá lo ___ sabido antes.","hubiera",["había","habría","hube"],"전에 알았더라면 좋았을 텐데."],["Quienquiera que ___, dile que no estoy.","sea",["es","fue","será"],"누가 오든 나 없다고 전해 줘."]]};
const ES_ORDERX={
 A1:[["Yo tengo un perro.","나는 개 한 마리가 있어요."],["Ella bebe agua.","그녀는 물을 마셔요."]],
 A2:[["La tienda está cerca de mi casa.","그 가게는 우리 집 근처에 있어요."],["Necesito comprar zapatos nuevos.","나는 새 신발을 사야 해요."]],
 B1:[["Me mudé a esta ciudad hace un año.","나는 1년 전에 이 도시로 이사 왔어요."],["Prefiero quedarme en casa este fin de semana.","이번 주말에는 집에 있고 싶어요."]],
 B2:[["Es fundamental evaluar los riesgos antes de decidir.","결정하기 전에 위험을 평가하는 것이 필수적이에요."],["La empresa logró disminuir sus costos este año.","그 회사는 올해 비용을 줄이는 데 성공했어요."]],
 C1:[["Conviene matizar esa afirmación antes de publicarla.","그 주장은 발표하기 전에 세밀히 다듬는 게 좋아요."],["Su silencio no hizo más que agravar la situación.","그의 침묵은 상황을 악화시켰을 뿐이에요."]],
 C2:[["Nadie supo explicar la razón de su repentina marcha.","아무도 그가 갑자기 떠난 이유를 설명하지 못했어요."],["Aquel recuerdo, lejano pero nítido, seguía persiguiéndola.","멀지만 선명한 그 기억은 계속 그녀를 따라다녔어요."]]};
Object.keys(ES_WORDSX).forEach(k=>{ES_WORDS[k].push(...ES_WORDSX[k]);ES_FILL[k].push(...ES_FILLX[k]);ES_ORDER[k].push(...ES_ORDERX[k])});

/* 상황 대화 — 스페인어 한마디를 듣고 알맞은 대답을 고르는 게임 [말, 정답, 오답들, 한국어 뜻] */
const ES_SIT={
 A1:[["¡Hola! ¿Cómo estás?","Bien, gracias.",["Me llamo Ana.","Tengo un gato.","Es mi casa."],"안녕! 어떻게 지내?"],["¿Cómo te llamas?","Me llamo Luis.",["Muy bien, gracias.","Es una mesa.","Vivo en Seúl."],"이름이 뭐예요?"],["¿Quieres agua?","Sí, por favor.",["Me llamo Rosa.","Es un libro.","Tengo un perro grande."],"물 마실래요?"]],
 A2:[["¿Dónde vives?","Vivo cerca del mercado.",["Tengo veinte años.","Me gusta el pan.","Voy mañana."],"어디에 살아요?"],["¿Cuánto cuestan estos zapatos?","Cuestan treinta euros.",["Hoy hace mucho sol.","Vivo con mi madre.","Mi cumpleaños es en mayo."],"이 신발은 얼마예요?"],["¿Qué tiempo hace hoy?","Hace frío y llueve.",["Me llamo Carlos.","Es mi hermano mayor.","Voy en tren a la escuela."],"오늘 날씨 어때요?"]],
 B1:[["¿Qué hiciste el fin de semana?","Fui a la playa con mis amigos.",["Me gusta mucho el café.","Mi hermana vive en Madrid.","Es muy caro para mí."],"주말에 뭐 했어요?"],["¿Podrías ayudarme con la tarea?","Claro, con mucho gusto.",["No, ayer llovió mucho.","Sí, es mi cumpleaños.","El tren sale a las ocho."],"숙제 좀 도와줄 수 있어요?"],["¿Desde cuándo estudias español?","Llevo dos años estudiándolo.",["Me mudé a una ciudad grande.","Tengo mucha hambre.","Es muy caro para mí."],"스페인어는 언제부터 공부했어요?"]],
 B2:[["Me temo que no podré asistir a la reunión.","No se preocupe, la reprogramaremos.",["Qué suerte, es mi fiesta favorita.","Sí, el perro está en casa.","Perfecto, hoy compro pan."],"회의에 참석하지 못할 것 같아요."],["¿Qué opinas de la nueva propuesta?","Creo que tiene ventajas, pero hay riesgos.",["Ayer fui al mercado.","Me llamo Pablo.","Está a dos calles de aquí."],"새 제안에 대해 어떻게 생각해요?"],["¿Cómo piensas alcanzar tus objetivos este año?","Voy a mantener la constancia y evaluar mi progreso.",["Ayer alcancé el tren por poco.","Los zapatos son baratos.","Mi madre cocina muy bien."],"올해 목표를 어떻게 달성할 거예요?"]],
 C1:[["A tenor de los resultados, ¿deberíamos replantear la estrategia?","Sin duda, convendría revisarla cuanto antes.",["Sí, el tren llega mañana.","No me gusta el postre.","Tengo hambre desde ayer."],"결과를 보면 전략을 다시 짜야 할까요?"],["No te lo tomes a mal, pero esa idea no me convence.","Tranquilo, agradezco tu franqueza.",["Gracias, ¡feliz cumpleaños!","Vale, compraré más leche.","Estoy de acuerdo, hace calor."],"기분 나쁘게 듣지 마, 그 아이디어는 와닿지 않아."],["¿Crees que el acuerdo mermará nuestra ventaja?","No necesariamente, pero conviene matizar las cláusulas.",["Me gusta pasear junto al río.","Hoy es martes, ¿verdad?","Mi vecino tiene un gato."],"그 합의가 우리 우위를 줄일까요?"]],
 C2:[["Dicen que a quien madruga Dios le ayuda.","Eso dicen, pero yo rindo más por la noche.",["Sí, mañana compro el billete de tren.","Me temo que no tengo hermanos.","Ese refrán lo escribí con tinta roja."],"일찍 일어나는 사람을 하늘이 돕는다고들 하죠."],["No hay mal que por bien no venga.","Cierto, a veces los tropiezos nos enseñan más.",["Qué rico, quiero más pan.","No, la ventana está cerrada.","Mi vecino tiene un gato."],"전화위복이라고들 하죠."],["Aquel silencio resultaba casi insondable.","Sí, parecía esconder algo inefable.",["Sí, compré pan y leche.","No, el mercado cierra hoy.","Mi vecino tiene un gato."],"그 침묵은 거의 헤아릴 수 없을 정도였어요."]]};
