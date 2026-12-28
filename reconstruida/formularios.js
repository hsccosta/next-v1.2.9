/* Observatório das Nascentes — textos dos formulários (v.1.2.13).
 * Ficha de campo da aba Identificação (com biodiversidade), balão "Sugerir correção" e termo de participação,
 * em português, inglês (no estilo do ASD-STE100) e espanhol. As listas são [valor, rótulo].
 * O app ainda não tem servidor: os envios saem pelo e-mail de quem preenche, para CONTATO_EMAIL
 * (o mesmo contato já publicado na aba Sobre).
 */
const CONTATO_EMAIL = "henriquesccosta@gmail.com";

const TERMOS = {
  pt: `<h4>Termo de participação e uso dos dados</h4>
<p><b>Observatório das Nascentes — APA de Campinas.</b> Projeto de pesquisa de doutorado de Henrique Simões de Carvalho Costa sobre as nascentes da Área de Proteção Ambiental de Campinas. Contato: ${CONTATO_EMAIL}.</p>
<ol>
<li><b>O que você envia.</b> Informações sobre a nascente (se existe, a água, o entorno, plantas e animais), fotos, coordenadas e, se quiser, seu nome e contato. A participação é voluntária.</li>
<li><b>Para que os dados são usados.</b> (a) Pesquisa acadêmica: análises, tese, artigos, relatórios e apresentações científicas. (b) Divulgação em campanhas de conservação e recuperação de nascentes autorizadas pela coordenação do Observatório. (c) Correção e melhoria dos dados do Observatório.</li>
<li><b>O que não fazemos.</b> Não vendemos nem repassamos seus dados pessoais. Seu nome e contato não são publicados sem a sua autorização. Nas publicações, os dados aparecem sem identificar quem enviou. A posição exata de nascentes em propriedades privadas e de espécies ameaçadas só é divulgada de forma aproximada.</li>
<li><b>Fotos.</b> Ao enviar fotos, você declara que as fez ou tem permissão para enviá-las e autoriza o uso nas finalidades acima, com crédito se você pedir. Evite fotos em que pessoas possam ser reconhecidas.</li>
<li><b>Seus direitos.</b> Você pode pedir, a qualquer momento, para ver, corrigir ou apagar os seus dados, pelo e-mail acima (Lei Geral de Proteção de Dados, Lei nº 13.709/2018).</li>
<li><b>Como o envio funciona hoje.</b> O app ainda não tem servidor: o envio sai pelo seu e-mail, e uma cópia fica guardada só neste aparelho até você apagar.</li>
</ol>`,
  en: `<h4>Participation and data use terms</h4>
<p><b>Springs Observatory — Campinas APA.</b> This is a doctoral research project by Henrique Simões de Carvalho Costa about the springs of the Campinas Environmental Protection Area. Contact: ${CONTATO_EMAIL}.</p>
<ol>
<li><b>What you send.</b> Data about the spring (if it exists, the water, the area around it, plants and animals), photos, coordinates and, if you want, your name and contact. Participation is voluntary.</li>
<li><b>How we use the data.</b> (a) Academic research: analyses, thesis, articles, reports and scientific presentations. (b) Communication in spring conservation and restoration campaigns that the Observatory coordination approves. (c) Correction and improvement of the Observatory data.</li>
<li><b>What we do not do.</b> We do not sell or give your personal data to other persons. We do not publish your name and contact without your approval. Publications do not identify the person who sent the data. We show the exact position of springs on private land and of threatened species only as an approximate position.</li>
<li><b>Photos.</b> When you send photos, you declare that you took them or have permission to send them. You approve their use for the purposes above, with credit if you ask for it. Do not send photos that show the faces of persons.</li>
<li><b>Your rights.</b> At any time, you can ask to see, correct or delete your data. Send an e-mail to the address above (Brazilian General Data Protection Law, Law 13.709/2018).</li>
<li><b>How sending works now.</b> The app does not have a server yet. You send the data with your e-mail. A copy stays only on this device until you delete it.</li>
</ol>`,
  es: `<h4>Término de participación y uso de los datos</h4>
<p><b>Observatorio de Nacientes — APA de Campinas.</b> Proyecto de investigación doctoral de Henrique Simões de Carvalho Costa sobre las nacientes del Área de Protección Ambiental de Campinas. Contacto: ${CONTATO_EMAIL}.</p>
<ol>
<li><b>Lo que usted envía.</b> Información sobre la naciente (si existe, el agua, el entorno, plantas y animales), fotos, coordenadas y, si quiere, su nombre y contacto. La participación es voluntaria.</li>
<li><b>Para qué se usan los datos.</b> (a) Investigación académica: análisis, tesis, artículos, informes y presentaciones científicas. (b) Divulgación en campañas de conservación y recuperación de nacientes autorizadas por la coordinación del Observatorio. (c) Corrección y mejora de los datos del Observatorio.</li>
<li><b>Lo que no hacemos.</b> No vendemos ni cedemos sus datos personales. Su nombre y contacto no se publican sin su autorización. En las publicaciones, los datos aparecen sin identificar a quien los envió. La posición exacta de nacientes en propiedades privadas y de especies amenazadas solo se divulga de forma aproximada.</li>
<li><b>Fotos.</b> Al enviar fotos, usted declara que las tomó o que tiene permiso para enviarlas y autoriza su uso para los fines anteriores, con crédito si lo pide. Evite fotos en las que se pueda reconocer a personas.</li>
<li><b>Sus derechos.</b> Puede pedir en cualquier momento ver, corregir o borrar sus datos, por el correo indicado arriba (Ley General de Protección de Datos de Brasil, Ley n.º 13.709/2018).</li>
<li><b>Cómo funciona el envío hoy.</b> La aplicación aún no tiene servidor: el envío sale por su correo, y una copia queda guardada solo en este dispositivo hasta que usted la borre.</li>
</ol>`,
};

const FORM = {
  pt: {
    termo: {
      ler: "Ler o termo",
      aceito: "Li e aceito o termo: os dados que envio podem ser usados em pesquisa acadêmica e na divulgação de campanhas autorizadas pelo Observatório.",
      nomePublico: "Autorizo citar meu nome como responsável ou protetor(a) da nascente.",
    },
    comum: {
      gps: "Usar minha localização", gpsEspera: "Procurando a sua posição…", gpsOk: "Posição capturada (precisão de cerca de {p} m).", gpsNao: "Este aparelho não informa a posição.", gpsErro: "Não foi possível pegar a posição: {e}",
      lat: "Latitude", lon: "Longitude", enviar: "Enviar por e-mail", copiar: "Copiar texto", fechar: "Fechar",
      copiado: "Texto copiado. Cole num e-mail para {e}.", abriu: "Abrimos o seu e-mail com o texto pronto. Uma cópia ficou guardada neste aparelho.",
      comoEnvia: "O e-mail abre no seu aparelho com o texto pronto; é só enviar (e anexar as fotos, se tiver). Se não abrir, use “Copiar texto” e mande para {e}.",
      faltaTermo: "Para enviar, aceite o termo.", sim: "Sim", nao: "Não", vazio: "—",
    },
    corr: {
      balao: "Sugerir correção", balaoTitulo: "Viu um dado errado? Sugira uma correção",
      titulo: "Sugerir correção de dados",
      intro: "Viu algo errado no Observatório? Conte para nós. Cada sugestão é conferida antes de mudar os dados.",
      oQue: "O que está errado?",
      tipos: [["existencia", "A nascente não existe neste lugar"], ["posicao", "A nascente existe, mas está em outro lugar"], ["propriedade", "Propriedade ou CAR errado"], ["classes", "Uso e cobertura da terra errado"], ["outro", "Outro dado"]],
      nascente: "Número da nascente", propriedade: "Propriedade (CAR), se souber",
      comoSabe: "Como você sabe?", comoSabeOpcoes: [["local", "Fui ao local"], ["conheco", "Conheço bem a área"], ["imagem", "Vi em imagem de satélite ou mapa"], ["outro", "Outro"]],
      ondeEsta: "Onde a nascente está de verdade?",
      ondeDica: "No local, toque em “Usar minha localização”. Fora dele, copie as coordenadas de um mapa (no Google Maps, clique com o botão direito no ponto).",
      descricao: "Descreva o que está errado e como deveria ser",
      descricaoDica: "Ex.: a nascente fica uns 80 m abaixo, perto do bambuzal; o ponto do mapa está no pasto.",
      fotos: "Fotos (opcional)",
      contato: "Seu contato (opcional, para tirarmos dúvidas)", nome: "Nome", emailTel: "E-mail ou telefone",
      faltaTipo: "Escolha o que está errado.", faltaDescricao: "Descreva o que está errado.",
      assunto: "Correção de dados — {tipo} — nascente {n}",
      perguntaNascente: "Esta nascente não existe ou está em outro lugar? Avise-nos",
    },
    id: {
      intro: "Ficha de campo da nascente. Preencha o que souber: só o termo é obrigatório. A ficha fica guardada neste aparelho enquanto você preenche.",
      secQual: "1. Qual nascente", nascente: "Número da nascente", propriedade: "Número da propriedade (CAR)", nomeNascente: "Nome da nascente (como é conhecida)", data: "Data da visita",
      secHoje: "2. A nascente hoje (água e entorno)",
      existe: "Essa nascente existe neste ponto?",
      existeOpcoes: [["sim_perene", "Sim, com água o ano todo"], ["sim_seca", "Sim, mas seca em parte do ano"], ["secou", "Existia, mas secou"], ["nao_existe", "Não existe neste ponto"], ["nao_sei", "Não sei"]],
      tipo: "Como a água aparece?", tipoOpcoes: [["olho", "Num ponto (olho-d'água)"], ["brejo", "Num brejo ou área encharcada"], ["varias", "Em várias saídas pequenas"], ["nao_sei", "Não sei"]],
      vazao: "Quanta água?", vazaoOpcoes: [["umido", "Só umidade no chão"], ["filete", "Um filete"], ["lento", "Enche um balde de 10 L em mais de 1 minuto"], ["rapido", "Enche um balde de 10 L em menos de 1 minuto"], ["nao_sei", "Não sei"]],
      aspecto: "Como está a água?", aspectoOpcoes: [["limpa", "Limpa"], ["turva", "Turva"], ["cheiro", "Com cheiro"], ["espuma", "Com espuma ou óleo"], ["lixo", "Com lixo"]],
      usos: "Para que a água é usada?", usosOpcoes: [["consumo", "Beber e uso da casa"], ["animais", "Animais"], ["irrigacao", "Irrigação"], ["lazer", "Lazer"], ["nenhum", "Nenhum uso"]],
      entorno: "O que há em volta (até 50 m)?", entornoOpcoes: [["mata", "Mata"], ["recuperacao", "Mata em recuperação"], ["pasto", "Pasto ou plantação"], ["construcao", "Construções ou solo exposto"]],
      cerca: "A nascente está cercada?", cercaOpcoes: [["sim", "Sim"], ["parte", "Em parte"], ["nao", "Não"]],
      ameacas: "O que ameaça a nascente?", ameacasOpcoes: [["gado", "Gado pisoteando"], ["erosao", "Erosão"], ["assoreamento", "Terra acumulada (assoreamento)"], ["lixo", "Lixo"], ["esgoto", "Esgoto"], ["agrotoxico", "Agrotóxico"], ["fogo", "Fogo"], ["canalizacao", "Canalização ou drenagem"]],
      secBio: "3. Plantas e animais (biodiversidade)",
      bioIntro: "Registre as espécies que você viu ou ouviu perto da nascente. Se não souber o nome científico, deixe em branco.",
      addPlanta: "+ Adicionar planta", addAnimal: "+ Adicionar animal", remover: "Remover", planta: "Planta", animal: "Animal",
      grupo: "Grupo",
      gruposPlanta: [["arvore", "Árvore"], ["arbusto", "Arbusto"], ["erva", "Erva ou capim"], ["trepadeira", "Trepadeira (cipó)"], ["epifita", "Epífita (bromélia, orquídea)"], ["samambaia", "Samambaia"], ["outra", "Outra"]],
      gruposAnimal: [["ave", "Ave"], ["mamifero", "Mamífero"], ["reptil", "Réptil"], ["anfibio", "Anfíbio (sapo, rã, perereca)"], ["peixe", "Peixe"], ["inseto", "Inseto"], ["invertebrado", "Outro invertebrado"], ["outro", "Outro"]],
      nomePopular: "Nome popular", nomeCientifico: "Nome científico (se souber)",
      registro: "Como registrou", registroOpcoes: [["vi", "Vi"], ["ouvi", "Ouvi"], ["foto", "Fotografei"], ["vestigio", "Pegada ou outro vestígio"]],
      quantidade: "Quantos", quantidadeOpcoes: [["1", "1"], ["2-5", "2 a 5"], ["6-20", "6 a 20"], ["20+", "Mais de 20"]],
      origem: "Origem", origemOpcoes: [["nativa", "Nativa"], ["exotica", "Exótica"], ["nao_sei", "Não sei"]],
      obs: "Observação", semEspecies: "Nenhuma espécie registrada ainda.",
      secPessoas: "4. Pessoas, fotos e observações", responsavel: "Responsável ou protetor(a)", apoiador: "Apoiador(a)", descricao: "Descrição", oportunidades: "Oportunidades", desafios: "Desafios",
      fotos: "Fotos", fotosDica: "As fotos vão como anexo do e-mail; o app guarda só os nomes dos arquivos.",
      secContato: "5. Quem preencheu (opcional)", nome: "Nome", emailTel: "E-mail ou telefone", perfil: "Você é",
      perfilOpcoes: [["proprietario", "Proprietário(a)"], ["morador", "Morador(a)"], ["tecnico", "Técnico(a)"], ["pesquisador", "Pesquisador(a)"], ["estudante", "Estudante"], ["outro", "Outro"]],
      secTermo: "6. Termo de participação",
      salvar: "Salvar neste aparelho", limpar: "Limpar ficha", confirmaLimpar: "Apagar a ficha deste aparelho?",
      salvo: "Ficha guardada neste aparelho às {h}.", limpo: "Ficha limpa.", restaurado: "Continuando a ficha guardada em {h}.",
      assunto: "Ficha de campo — nascente {n}",
    },
  },
  en: {
    termo: {
      ler: "Read the terms",
      aceito: "I read and accept the terms: the data that I send can be used for academic research and in campaigns that the Observatory approves.",
      nomePublico: "You can show my name as the person who takes care of the spring.",
    },
    comum: {
      gps: "Use my location", gpsEspera: "Getting your position…", gpsOk: "Position received (accuracy approximately {p} m).", gpsNao: "This device does not give its position.", gpsErro: "Cannot get the position: {e}",
      lat: "Latitude", lon: "Longitude", enviar: "Send by e-mail", copiar: "Copy text", fechar: "Close",
      copiado: "Text copied. Paste it in an e-mail to {e}.", abriu: "Your e-mail app opened with the text. A copy stays on this device.",
      comoEnvia: "Your e-mail app opens with the text. Send the e-mail (and attach the photos, if you have them). If the e-mail app does not open, use “Copy text” and send it to {e}.",
      faltaTermo: "To send, accept the terms.", sim: "Yes", nao: "No", vazio: "—",
    },
    corr: {
      balao: "Report an error", balaoTitulo: "Did you see wrong data? Tell us",
      titulo: "Report a data error",
      intro: "Did you see wrong data in the Observatory? Tell us. We check each report before we change the data.",
      oQue: "What is wrong?",
      tipos: [["existencia", "The spring is not at this location"], ["posicao", "The spring exists, but it is at a different location"], ["propriedade", "The property or CAR is wrong"], ["classes", "The land use or land cover is wrong"], ["outro", "Other data"]],
      nascente: "Spring number", propriedade: "Property (CAR), if you know it",
      comoSabe: "How do you know?", comoSabeOpcoes: [["local", "I went to the location"], ["conheco", "I know the area well"], ["imagem", "I saw it on a satellite image or map"], ["outro", "Other"]],
      ondeEsta: "Where is the spring?",
      ondeDica: "At the location, push “Use my location”. At a different location, copy the coordinates from a map (in Google Maps, right-click the point).",
      descricao: "Tell us what is wrong and what is correct",
      descricaoDica: "Example: the spring is approximately 80 m lower, near the bamboo. The point on the map is in the pasture.",
      fotos: "Photos (optional)",
      contato: "Your contact (optional, if we have questions)", nome: "Name", emailTel: "E-mail or phone",
      faltaTipo: "Select what is wrong.", faltaDescricao: "Tell us what is wrong.",
      assunto: "Data error — {tipo} — spring {n}",
      perguntaNascente: "Is this spring not here, or at a different location? Tell us",
    },
    id: {
      intro: "Field form for the spring. Fill in the data that you know. Only the terms are necessary. This device keeps the form while you fill it in.",
      secQual: "1. Which spring", nascente: "Spring number", propriedade: "Property number (CAR)", nomeNascente: "Name of the spring (local name)", data: "Date of the visit",
      secHoje: "2. The spring now (water and area around it)",
      existe: "Does this spring exist at this point?",
      existeOpcoes: [["sim_perene", "Yes, with water all year"], ["sim_seca", "Yes, but it is dry for part of the year"], ["secou", "It existed, but it is dry now"], ["nao_existe", "It does not exist at this point"], ["nao_sei", "I do not know"]],
      tipo: "How does the water come out?", tipoOpcoes: [["olho", "At one point"], ["brejo", "In a marsh or wet area"], ["varias", "At many small points"], ["nao_sei", "I do not know"]],
      vazao: "How much water?", vazaoOpcoes: [["umido", "Only wet ground"], ["filete", "A thin flow"], ["lento", "It fills a 10 L bucket in more than 1 minute"], ["rapido", "It fills a 10 L bucket in less than 1 minute"], ["nao_sei", "I do not know"]],
      aspecto: "What is the condition of the water?", aspectoOpcoes: [["limpa", "Clean"], ["turva", "Not clear"], ["cheiro", "With a smell"], ["espuma", "With foam or oil"], ["lixo", "With waste"]],
      usos: "How do people use the water?", usosOpcoes: [["consumo", "Drinking and home use"], ["animais", "Animals"], ["irrigacao", "Irrigation"], ["lazer", "Recreation"], ["nenhum", "No use"]],
      entorno: "What is around the spring (up to 50 m)?", entornoOpcoes: [["mata", "Forest"], ["recuperacao", "Forest in recovery"], ["pasto", "Pasture or crops"], ["construcao", "Buildings or bare soil"]],
      cerca: "Is there a fence around the spring?", cercaOpcoes: [["sim", "Yes"], ["parte", "Partially"], ["nao", "No"]],
      ameacas: "What are the threats to the spring?", ameacasOpcoes: [["gado", "Cattle"], ["erosao", "Erosion"], ["assoreamento", "Sediment in the water"], ["lixo", "Waste"], ["esgoto", "Sewage"], ["agrotoxico", "Pesticides"], ["fogo", "Fire"], ["canalizacao", "Pipes or drainage"]],
      secBio: "3. Plants and animals (biodiversity)",
      bioIntro: "Record the species that you saw or heard near the spring. If you do not know the scientific name, leave it empty.",
      addPlanta: "+ Add a plant", addAnimal: "+ Add an animal", remover: "Remove", planta: "Plant", animal: "Animal",
      grupo: "Group",
      gruposPlanta: [["arvore", "Tree"], ["arbusto", "Shrub"], ["erva", "Herb or grass"], ["trepadeira", "Climbing plant"], ["epifita", "Epiphyte (bromeliad, orchid)"], ["samambaia", "Fern"], ["outra", "Other"]],
      gruposAnimal: [["ave", "Bird"], ["mamifero", "Mammal"], ["reptil", "Reptile"], ["anfibio", "Amphibian (frog, toad)"], ["peixe", "Fish"], ["inseto", "Insect"], ["invertebrado", "Other invertebrate"], ["outro", "Other"]],
      nomePopular: "Common name", nomeCientifico: "Scientific name (if you know it)",
      registro: "How did you record it", registroOpcoes: [["vi", "I saw it"], ["ouvi", "I heard it"], ["foto", "I took a photo"], ["vestigio", "Footprint or other sign"]],
      quantidade: "How many", quantidadeOpcoes: [["1", "1"], ["2-5", "2 to 5"], ["6-20", "6 to 20"], ["20+", "More than 20"]],
      origem: "Origin", origemOpcoes: [["nativa", "Native"], ["exotica", "Not native"], ["nao_sei", "I do not know"]],
      obs: "Note", semEspecies: "No species recorded yet.",
      secPessoas: "4. People, photos and notes", responsavel: "Person who takes care of the spring", apoiador: "Supporter", descricao: "Description", oportunidades: "Opportunities", desafios: "Problems",
      fotos: "Photos", fotosDica: "Attach the photos to the e-mail. The app keeps only the file names.",
      secContato: "5. Person who filled in the form (optional)", nome: "Name", emailTel: "E-mail or phone", perfil: "You are",
      perfilOpcoes: [["proprietario", "Land owner"], ["morador", "Resident"], ["tecnico", "Technician"], ["pesquisador", "Researcher"], ["estudante", "Student"], ["outro", "Other"]],
      secTermo: "6. Participation terms",
      salvar: "Save on this device", limpar: "Clear the form", confirmaLimpar: "Delete the form from this device?",
      salvo: "This device kept the form at {h}.", limpo: "The form is clear.", restaurado: "You continue the form from {h}.",
      assunto: "Field form — spring {n}",
    },
  },
  es: {
    termo: {
      ler: "Leer el término",
      aceito: "Leí y acepto el término: los datos que envío pueden usarse en investigación académica y en la divulgación de campañas autorizadas por el Observatorio.",
      nomePublico: "Autorizo citar mi nombre como responsable o protector(a) de la naciente.",
    },
    comum: {
      gps: "Usar mi ubicación", gpsEspera: "Buscando su posición…", gpsOk: "Posición capturada (precisión de unos {p} m).", gpsNao: "Este dispositivo no informa la posición.", gpsErro: "No fue posible obtener la posición: {e}",
      lat: "Latitud", lon: "Longitud", enviar: "Enviar por correo", copiar: "Copiar texto", fechar: "Cerrar",
      copiado: "Texto copiado. Péguelo en un correo para {e}.", abriu: "Abrimos su correo con el texto listo. Una copia quedó guardada en este dispositivo.",
      comoEnvia: "El correo se abre en su dispositivo con el texto listo; solo tiene que enviarlo (y adjuntar las fotos, si tiene). Si no se abre, use “Copiar texto” y envíelo a {e}.",
      faltaTermo: "Para enviar, acepte el término.", sim: "Sí", nao: "No", vazio: "—",
    },
    corr: {
      balao: "Sugerir corrección", balaoTitulo: "¿Vio un dato erróneo? Sugiera una corrección",
      titulo: "Sugerir corrección de datos",
      intro: "¿Vio algo erróneo en el Observatorio? Cuéntenos. Cada sugerencia se revisa antes de cambiar los datos.",
      oQue: "¿Qué está mal?",
      tipos: [["existencia", "La naciente no existe en este lugar"], ["posicao", "La naciente existe, pero está en otro lugar"], ["propriedade", "Propiedad o CAR erróneo"], ["classes", "Uso y cobertura de la tierra erróneo"], ["outro", "Otro dato"]],
      nascente: "Número de la naciente", propriedade: "Propiedad (CAR), si la sabe",
      comoSabe: "¿Cómo lo sabe?", comoSabeOpcoes: [["local", "Fui al lugar"], ["conheco", "Conozco bien la zona"], ["imagem", "Lo vi en una imagen satelital o mapa"], ["outro", "Otro"]],
      ondeEsta: "¿Dónde está realmente la naciente?",
      ondeDica: "En el lugar, toque “Usar mi ubicación”. Fuera de él, copie las coordenadas de un mapa (en Google Maps, clic derecho en el punto).",
      descricao: "Describa qué está mal y cómo debería ser",
      descricaoDica: "Ej.: la naciente está unos 80 m más abajo, cerca del bambú; el punto del mapa está en el pasto.",
      fotos: "Fotos (opcional)",
      contato: "Su contacto (opcional, para aclarar dudas)", nome: "Nombre", emailTel: "Correo o teléfono",
      faltaTipo: "Elija qué está mal.", faltaDescricao: "Describa qué está mal.",
      assunto: "Corrección de datos — {tipo} — naciente {n}",
      perguntaNascente: "¿Esta naciente no existe o está en otro lugar? Avísenos",
    },
    id: {
      intro: "Ficha de campo de la naciente. Complete lo que sepa: solo el término es obligatorio. La ficha queda guardada en este dispositivo mientras la completa.",
      secQual: "1. Qué naciente", nascente: "Número de la naciente", propriedade: "Número de la propiedad (CAR)", nomeNascente: "Nombre de la naciente (como se la conoce)", data: "Fecha de la visita",
      secHoje: "2. La naciente hoy (agua y entorno)",
      existe: "¿Esta naciente existe en este punto?",
      existeOpcoes: [["sim_perene", "Sí, con agua todo el año"], ["sim_seca", "Sí, pero se seca parte del año"], ["secou", "Existía, pero se secó"], ["nao_existe", "No existe en este punto"], ["nao_sei", "No sé"]],
      tipo: "¿Cómo aparece el agua?", tipoOpcoes: [["olho", "En un punto (ojo de agua)"], ["brejo", "En un humedal o zona encharcada"], ["varias", "En varias salidas pequeñas"], ["nao_sei", "No sé"]],
      vazao: "¿Cuánta agua?", vazaoOpcoes: [["umido", "Solo humedad en el suelo"], ["filete", "Un hilo de agua"], ["lento", "Llena un balde de 10 L en más de 1 minuto"], ["rapido", "Llena un balde de 10 L en menos de 1 minuto"], ["nao_sei", "No sé"]],
      aspecto: "¿Cómo está el agua?", aspectoOpcoes: [["limpa", "Limpia"], ["turva", "Turbia"], ["cheiro", "Con olor"], ["espuma", "Con espuma o aceite"], ["lixo", "Con basura"]],
      usos: "¿Para qué se usa el agua?", usosOpcoes: [["consumo", "Beber y uso doméstico"], ["animais", "Animales"], ["irrigacao", "Riego"], ["lazer", "Recreación"], ["nenhum", "Ningún uso"]],
      entorno: "¿Qué hay alrededor (hasta 50 m)?", entornoOpcoes: [["mata", "Bosque"], ["recuperacao", "Bosque en recuperación"], ["pasto", "Pasto o cultivo"], ["construcao", "Construcciones o suelo expuesto"]],
      cerca: "¿La naciente está cercada?", cercaOpcoes: [["sim", "Sí"], ["parte", "En parte"], ["nao", "No"]],
      ameacas: "¿Qué amenaza a la naciente?", ameacasOpcoes: [["gado", "Ganado pisoteando"], ["erosao", "Erosión"], ["assoreamento", "Tierra acumulada (sedimentación)"], ["lixo", "Basura"], ["esgoto", "Aguas residuales"], ["agrotoxico", "Agroquímicos"], ["fogo", "Fuego"], ["canalizacao", "Canalización o drenaje"]],
      secBio: "3. Plantas y animales (biodiversidad)",
      bioIntro: "Registre las especies que vio u oyó cerca de la naciente. Si no sabe el nombre científico, déjelo en blanco.",
      addPlanta: "+ Agregar planta", addAnimal: "+ Agregar animal", remover: "Quitar", planta: "Planta", animal: "Animal",
      grupo: "Grupo",
      gruposPlanta: [["arvore", "Árbol"], ["arbusto", "Arbusto"], ["erva", "Hierba o pasto"], ["trepadeira", "Trepadora (liana)"], ["epifita", "Epífita (bromelia, orquídea)"], ["samambaia", "Helecho"], ["outra", "Otra"]],
      gruposAnimal: [["ave", "Ave"], ["mamifero", "Mamífero"], ["reptil", "Reptil"], ["anfibio", "Anfibio (sapo, rana)"], ["peixe", "Pez"], ["inseto", "Insecto"], ["invertebrado", "Otro invertebrado"], ["outro", "Otro"]],
      nomePopular: "Nombre común", nomeCientifico: "Nombre científico (si lo sabe)",
      registro: "Cómo lo registró", registroOpcoes: [["vi", "Lo vi"], ["ouvi", "Lo oí"], ["foto", "Lo fotografié"], ["vestigio", "Huella u otro rastro"]],
      quantidade: "Cuántos", quantidadeOpcoes: [["1", "1"], ["2-5", "2 a 5"], ["6-20", "6 a 20"], ["20+", "Más de 20"]],
      origem: "Origen", origemOpcoes: [["nativa", "Nativa"], ["exotica", "Exótica"], ["nao_sei", "No sé"]],
      obs: "Observación", semEspecies: "Todavía no hay especies registradas.",
      secPessoas: "4. Personas, fotos y observaciones", responsavel: "Responsable o protector(a)", apoiador: "Apoyo", descricao: "Descripción", oportunidades: "Oportunidades", desafios: "Desafíos",
      fotos: "Fotos", fotosDica: "Las fotos van adjuntas al correo; la aplicación guarda solo los nombres de los archivos.",
      secContato: "5. Quién completó (opcional)", nome: "Nombre", emailTel: "Correo o teléfono", perfil: "Usted es",
      perfilOpcoes: [["proprietario", "Propietario(a)"], ["morador", "Vecino(a)"], ["tecnico", "Técnico(a)"], ["pesquisador", "Investigador(a)"], ["estudante", "Estudiante"], ["outro", "Otro"]],
      secTermo: "6. Término de participación",
      salvar: "Guardar en este dispositivo", limpar: "Limpiar ficha", confirmaLimpar: "¿Borrar la ficha de este dispositivo?",
      salvo: "Ficha guardada en este dispositivo a las {h}.", limpo: "Ficha limpia.", restaurado: "Continuando la ficha guardada el {h}.",
      assunto: "Ficha de campo — naciente {n}",
    },
  },
};
