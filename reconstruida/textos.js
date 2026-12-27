/* =====================================================================
   Observatório das Nascentes — APA de Campinas
   Textos e listas fixas do aplicativo (versão reconstruída da v.1.2.9)

   Para mudar um texto da tela, procure-o aqui primeiro. A lógica fica
   em app.js e o visual em estilo.css.
   ===================================================================== */

const VERSAO = "1.2.10";

/* Endereço da API (FastAPI). Se ela não responder, o app usa os dados
   estáticos da pasta data/ ("fallback GeoJSON"). */
const API_URL = "http://127.0.0.1:8000";

/* Abas, na ordem em que aparecem. O título é também o nome usado no
   endereço da página (#Mapa, #Sobre...). */
const ABAS = [
  { title: "Buscar por Nascente", summary: "Consulta por ID da nascente, trajetória anual e classes de uso/cobertura." },
  { title: "Buscar por Propriedade", summary: "Consulta por CAR/propriedade e nascentes associadas." },
  { title: "Classe Predominante", summary: "Filtro por classe de uso e cobertura da terra." },
  { title: "Transições 2018-2023", summary: "Leitura de transições ambientais prioritárias." },
  { title: "Mapa", summary: "Mapa real preservado dentro da caixa, com camadas futuras controláveis." },
  { title: "Identificação", summary: "Registro participativo com GPS, fotos, relato e consentimento." },
  { title: "Plataforma", summary: "Arquitetura de interface moderna, API e banco geográfico." },
  { title: "Inteligência Ambiental", summary: "Fluxo Google Earth Engine / MapBiomas para indicadores territoriais." },
  { title: "Sobre", summary: "Contexto acadêmico, institucional e contato." },
];

/* Textos da parte de cima da página, nos três idiomas. */
const TEXTOS = {
  pt: {
    titleLead: "Observatório das",
    titleMiddle: "Mudanças de Uso e Cobertura da Terra em Áreas de",
    titleEnd: "Nascentes",
    language: "Idioma",
    lightMode: "Modo claro",
    sketchBadge: "Esboço mobile/tablet",
    sketchTitle: "Aplicativo para celular e tablet — esboço claro",
    sketchText: "Primeira camada visual para avaliar navegação por cartões, leitura em telas pequenas e troca de idioma antes de transformar em aplicativo final.",
    quickSearch: "Busca rápida",
    fieldMode: "Modo campo",
    savedDraft: "Rascunho local",
    openMap: "Abrir mapa interativo",
    seePlatform: "Ver arquitetura da plataforma",
    seeIntelligence: "Ver inteligência ambiental",
    previousBase: "Ver versão anterior v.1.2.9",
    milestone: "Etapa",
    milestoneText: "imagens de 2016 a 2023 sobre o relevo em 3D e dados da planilha de nascentes e propriedades corrigidos. A base visual anterior foi preservada.",
    tabsLabel: "Abas do Observatório",
  },
  en: {
    titleLead: "Springs",
    titleMiddle: "Land Use and Land Cover Change Observatory in",
    titleEnd: "Spring Areas",
    language: "Language",
    lightMode: "Light mode",
    sketchBadge: "Mobile/tablet draft",
    sketchTitle: "Phone and tablet app — light draft",
    sketchText: "First visual layer to review card navigation, small-screen reading, and language switching before turning it into the final app.",
    quickSearch: "Quick search",
    fieldMode: "Field mode",
    savedDraft: "Local draft",
    openMap: "Open interactive map",
    seePlatform: "View platform architecture",
    seeIntelligence: "View environmental intelligence",
    previousBase: "View previous version v.1.2.9",
    milestone: "Step",
    milestoneText: "2016–2023 images on 3D terrain and corrected spring and property data. The previous visual base was preserved.",
    tabsLabel: "Observatory tabs",
  },
  es: {
    titleLead: "Observatorio de",
    titleMiddle: "Cambios de Uso y Cobertura de la Tierra en Áreas de",
    titleEnd: "Nacientes",
    language: "Idioma",
    lightMode: "Modo claro",
    sketchBadge: "Boceto móvil/tablet",
    sketchTitle: "Aplicación para celular y tablet — boceto claro",
    sketchText: "Primera capa visual para evaluar navegación por tarjetas, lectura en pantallas pequeñas y cambio de idioma antes de convertirla en aplicación final.",
    quickSearch: "Búsqueda rápida",
    fieldMode: "Modo campo",
    savedDraft: "Borrador local",
    openMap: "Abrir mapa interactivo",
    seePlatform: "Ver arquitectura de la plataforma",
    seeIntelligence: "Ver inteligencia ambiental",
    previousBase: "Ver versión anterior v.1.2.9",
    milestone: "Etapa",
    milestoneText: "imágenes de 2016 a 2023 sobre el relieve en 3D y datos de manantiales y propiedades corregidos. Se preservó la base visual anterior.",
    tabsLabel: "Pestañas del Observatorio",
  },
};

/* Nomes das abas em inglês e espanhol (em português vale o próprio título). */
const NOMES_ABAS = {
  pt: {},
  en: {
    "Buscar por Nascente": "Search by Spring",
    "Buscar por Propriedade": "Search by Property",
    "Classe Predominante": "Predominant Class",
    "Transições 2018-2023": "Transitions 2018-2023",
    "Mapa": "Map",
    "Identificação": "Identification",
    "Plataforma": "Platform",
    "Inteligência Ambiental": "Environmental Intelligence",
    "Sobre": "About",
  },
  es: {
    "Buscar por Nascente": "Buscar por Naciente",
    "Buscar por Propriedade": "Buscar por Propiedad",
    "Classe Predominante": "Clase Predominante",
    "Transições 2018-2023": "Transiciones 2018-2023",
    "Mapa": "Mapa",
    "Identificação": "Identificación",
    "Plataforma": "Plataforma",
    "Inteligência Ambiental": "Inteligencia Ambiental",
    "Sobre": "Acerca de",
  },
};

/* Aba Plataforma: camadas da arquitetura. */
const CAMADAS_PLATAFORMA = [
  { name: "Interface", current: "Next.js / React / TypeScript", status: "Buscas reais frontend-backend nesta versão v.1.2.9", next: "Separar componentes menores e amadurecer responsividade por pontos." },
  { name: "Mapa", current: "OpenStreetMap incorporado preservado", status: "Preservado com segurança visual", next: "Migrar para Leaflet/MapLibre com camadas reais controláveis." },
  { name: "Dados", current: "GeoJSON local + status via API", status: "Fallback estático preservado se o backend estiver fora do ar", next: "Conectar PostgreSQL + PostGIS com nascentes, CAR, APA e histórico." },
  { name: "API", current: "FastAPI mínimo conectado", status: "Consultas reais de nascente/propriedade com fallback seguro", next: "Relacionar nascentes e propriedades; depois envio, upload e validação." },
  { name: "GEE", current: "Google Earth Engine monitorado", status: "Somente dry-run, sem autenticação real e sem custo acionado", next: "Validar credenciais e enquadramento antes de qualquer processamento." },
  { name: "Campo/mobile", current: "Formulário web responsivo", status: "Protótipo funcional de interface", next: "Adicionar PWA, rascunho offline e sincronização." },
];

/* Aba Plataforma: "Guarda-corpos desta etapa". */
const METAS_ETAPA = [
  "preservar base visual aprovada",
  "manter mapa real dentro da caixa",
  "melhorar leitura em celular",
  "conectar frontend ao backend com fallback seguro",
];

/* Legenda "Classes de Uso e Cobertura da Terra" (cores do MapBiomas). */
/* Classes MapBiomas presentes no raio de 100 m das nascentes, com as
   mesmas cores das imagens (coleção 2 beta, 10 m). */
const LEGENDA_CLASSES = [
  ["Formação Florestal", "#1f8d49"],
  ["Silvicultura", "#7a5900"],
  ["Campo Alagado e Área Pantanosa", "#519799"],
  ["Pastagem", "#edde8e"],
  ["Lavoura Temporária", "#C27BA0"],
  ["Mosaico de Usos", "#ffefc3"],
  ["Área Urbanizada", "#d4271e"],
  ["Outras Áreas não Vegetadas", "#db4d4f"],
  ["Rio, Lago e Oceano", "#2532e4"],
];

/* Nota sob a legenda (o Albers pediu para informar o exagero e a fonte do relevo). */
const NOTA_IMAGENS =
  "Imagens: classes do MapBiomas 10 m sobre o relevo do Copernicus GLO-30 (30 m), exagerado 2,5 vezes, visto do sul. Linha preta: APP de 50 m. Ponto azul: nascente. Áreas e percentuais vêm dos rasters, não das imagens.";

/* Aba Inteligência Ambiental: indicadores propostos. */
const INDICADORES = [
  { title: "Vegetação no entorno", metric: "50 m", text: "Proporção de formação florestal, campo alagado, pastagem, área urbanizada e outras classes no buffer de proteção." },
  { title: "Mudança de cobertura", metric: "2016–2025", text: "Trajetória anual de uso e cobertura no entorno da nascente, destacando perdas, ganhos e estabilidade." },
  { title: "Alerta de pressão", metric: "Prioridade", text: "Sinalização de perda de vegetação, urbanização, pastagem/lavoura ou conflito de uso." },
  { title: "Restauração", metric: "Potencial", text: "Oportunidades de cercamento, enriquecimento vegetal e pactuação com proprietários." },
  { title: "Validação participativa", metric: "Campo", text: "Cruzamento entre alerta remoto, foto, GPS, relato local e avaliação técnica." },
  { title: "Mediação informacional", metric: "Diálogo", text: "Conversão de dados técnicos em linguagem de decisão coletiva." },
];

/* Aba Transições 2018-2023: os 4 tipos de transição.
   codes = códigos MapBiomas usados quando a planilha não traz a coluna. */
const TIPOS_TRANSICAO = [
  { key: "transicao_vegetacao", label: "Formação florestal / vegetação", codes: ["3", "11"], sourceKeys: ["transicao_vegetacao", "transição_vegetação"] },
  { key: "transicao_agropecuaria", label: "Pastagem, lavoura e mosaico de usos", codes: ["15", "19", "21"], sourceKeys: ["transicao_agropecuaria", "transição_agropecuária"] },
  { key: "transicao_silvicultura", label: "Silvicultura", codes: ["9"], sourceKeys: ["transicao_silvicultura", "transição_silvicultura"] },
  { key: "transicao_urbano_agua", label: "Área urbanizada, água e outros usos", codes: ["24", "25", "33"], sourceKeys: ["transicao_urbano_agua", "transição_urbano_agua"] },
];

/* Anos da série de imagens de uso e cobertura. */
const ANOS_SERIE = [2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023];

/* Situação usada quando a API não responde (contagens dos GeoJSON). */
const STATUS_ESTATICO = {
  source: "static-geojson-fallback",
  total_datasets: 6,
  datasets: {
    apa: { file: "apa.geojson", exists: true, feature_count: 1, error: null },
    campinas: { file: "campinas.geojson", exists: true, feature_count: 1, error: null },
    car: { file: "car.geojson", exists: true, feature_count: 675, error: null },
    nascentes_campinas: { file: "nascentes_campinas.geojson", exists: true, feature_count: 2314, error: null },
    nascentes_50m_apa_campinas: { file: "nascentes_50m_apa_campinas.geojson", exists: true, feature_count: 1326, error: null },
    nascentes_50m_municipio_campinas: { file: "nascentes_50m_municipio_campinas.geojson", exists: true, feature_count: 2314, error: null },
  },
};
