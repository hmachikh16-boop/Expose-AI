import type { AiReply, AiRequest, ResearchLanguage } from '@shared/academic';

const DISCLAIMER: Record<ResearchLanguage, string> = {
  ar: '> **عرض تجريبي محلي:** لم يتصل التطبيق بخادم الذكاء الاصطناعي. هذا النص إرشادي عام وليس رداً من نموذج ذكاء اصطناعي.',
  fr: "> **Démo locale :** l'application n'a pas joint le serveur d'IA. Ce texte est un guide générique, pas une réponse d'un modèle d'IA.",
  en: '> **Local demo:** the app could not reach the AI server. This text is generic guidance, not a model-generated response.',
};

const noteLabel: Record<ResearchLanguage, string> = {
  ar: 'ملاحظتك',
  fr: 'Votre note',
  en: 'Your note',
};

/**
 * A transparent, offline fallback used ONLY when /api/ai is unreachable.
 * It never masquerades as a live model response.
 */
export function buildLocalDemoReply(request: AiRequest): AiReply {
  const { language } = request;
  const blocks: Record<ResearchLanguage, Record<string, string[]>> = {
    ar: {
      understand: [
        'فكّك عنوان «{title}» إلى مفاهيم، ثم عرّف كل مفهوم بكلماتك.',
        'حدد الحدود: الفئة، المكان، الفترة أو المجال الذي ستدرسه.',
        'اكتب ثلاثة أسئلة تريد أن يجيب عنها بحثك.',
        'ابحث عن مصادر حقيقية في مكتبتك أو ASJP وسجّل فقط ما قرأته.',
      ],
      problem: [
        'صُغ سؤالاً واحداً يبدأ بـ «إلى أي حد…» أو «كيف يمكن…».',
        'أضف سؤالين فرعيين فقط، ولا تكرر السؤال الرئيسي.',
        'تأكد أن السؤال قابل للبحث بمصادر أو بيانات متاحة.',
      ],
      hypotheses: [
        'اكتب فرضية واحدة توقعية مرتبطة بالمتغيرات في عنوانك.',
        'أضف لكل فرضية دليلاً محتملاً وطريقة فحص.',
        'لا تعتبر الفرضية نتيجة؛ يجب أن تقبل الرفض.',
      ],
      outline: [
        'اقترح خطة عامة: ## الإطار المفاهيمي، ## المنهجية، ## التحليل.',
        'أضف تحت كل فصل محورين أو ثلاثة بصيغة «- محور».',
        'عدّل العناوين حسب مصادرك الحقيقية لا حسب قالب جاهز.',
      ],
      introduction: [
        'المقدمة: سياق، تحديد الموضوع، إشكالية، فرضيات، أهمية، منهج، خطة.',
        'لا تعلن نتائج قبل الوصول إليها، ولا تكتب مقدمة طويلة.',
        'أعد كتابة المقدمة في الأخير بعد اكتمال الفصول.',
      ],
      chapter: [
        'ابدأ الفصل بجملة تبين هدفه، ثم قسّمه إلى محاور.',
        'لكل محور: فكرة، دليل، تفسير، ثم ربط بالإشكالية.',
        'أضف المراجع أثناء الكتابة وليس في النهاية.',
      ],
      analysis: [
        'افصل بين وصف المعطيات وتفسيرها.',
        'قارن النتائج واختبر كل فرضية بالدليل المؤيد والمعارض.',
        'اذكر حدود العينة والبيانات، وتجنب الأرقام بلا مصدر.',
      ],
      review: [
        'راجع كل فقرة: هل تخدم الإشكالية؟ هل ادعاؤها مدعوم؟',
        'ابحث عن الجمل الطويلة، المصطلحات غير الموحدة، والاقتباسات بلا توثيق.',
        'اقرأ النص بصوت مرتفع قبل التسليم.',
      ],
      conclusion: [
        'ذكّر بالإشكالية دون نسخ المقدمة.',
        'لخّص النتائج، ثم احكم على الفرضيات وأجب عن السؤال.',
        'اذكر الحدود والآفاق، ولا تضف مراجع أو معطيات جديدة.',
      ],
    },
    fr: {
      understand: [
        'Décomposez le titre « {title} » en concepts et définissez-les avec vos mots.',
        'Délimitez la population, le lieu, la période ou le corpus.',
        'Notez trois questions auxquelles votre travail devra répondre.',
        'Cherchez des sources réelles à la bibliothèque ou sur ASJP et n’enregistrez que ce que vous avez lu.',
      ],
      problem: [
        'Formulez une seule question principale (dans quelle mesure… / comment…).',
        'Ajoutez deux sous-questions sans répéter la principale.',
        'Vérifiez que la question est faisable avec des sources ou données accessibles.',
      ],
      hypotheses: [
        'Rédigez une hypothèse prédictive liée aux variables du sujet.',
        'Précisez pour chacune une preuve possible et un moyen de vérification.',
        'Une hypothèse reste provisoire et doit pouvoir être rejetée.',
      ],
      outline: [
        'Structure générique : ## Cadre conceptuel, ## Méthodologie, ## Analyse.',
        'Ajoutez deux ou trois sections par chapitre avec « - section ».',
        'Adaptez les titres à vos sources réelles, pas à un modèle figé.',
      ],
      introduction: [
        'Introduction : contexte, délimitation, problématique, hypothèses, intérêt, méthode, plan.',
        "N'annoncez pas de résultats que vous n'avez pas encore obtenus.",
        'Réécrivez l’introduction à la fin, quand les chapitres sont prêts.',
      ],
      chapter: [
        "Annoncez l'objectif du chapitre, puis divisez-le en sections.",
        'Pour chaque idée : affirmation, preuve, interprétation, lien avec la problématique.',
        'Ajoutez les références au fil de la rédaction.',
      ],
      analysis: [
        'Séparez la description des données de leur interprétation.',
        'Comparez les résultats et testez chaque hypothèse avec les preuves disponibles.',
        'Mentionnez les limites et évitez les chiffres sans source.',
      ],
      review: [
        'Pour chaque paragraphe : sert-il la problématique ? l’affirmation est-elle appuyée ?',
        'Repérez phrases longues, termes incohérents et citations non sourcées.',
        'Lisez le texte à voix haute avant la remise.',
      ],
      conclusion: [
        'Rappelez la problématique sans recopier l’introduction.',
        'Synthétisez les résultats, évaluez les hypothèses et répondez à la question.',
        'Ajoutez limites et perspectives, sans nouvelle source ni donnée.',
      ],
    },
    en: {
      understand: [
        'Break the title “{title}” into concepts and define each in your own words.',
        'Set boundaries: population, place, period or corpus.',
        'Write three questions your work must answer.',
        'Search for real sources in your library or on ASJP and record only what you actually read.',
      ],
      problem: [
        'Write one main question (“To what extent…” / “How can…”).',
        'Add only two sub-questions that do not repeat the main one.',
        'Check that accessible sources or data can answer the question.',
      ],
      hypotheses: [
        'Write one predictive hypothesis linked to the variables in your topic.',
        'For each, state plausible evidence and how you would test it.',
        'A hypothesis is provisional and must be open to rejection.',
      ],
      outline: [
        'Generic structure: ## Conceptual framework, ## Methodology, ## Analysis.',
        'Add two or three sections under each chapter using “- section”.',
        'Adapt titles to your real sources, not to a fixed template.',
      ],
      introduction: [
        'Introduction: context, scope, research problem, hypotheses, relevance, method, outline.',
        'Do not announce results you have not yet produced.',
        'Rewrite the introduction last, when the chapters are complete.',
      ],
      chapter: [
        'Open with the chapter’s purpose, then divide it into sections.',
        'For each idea: claim, evidence, interpretation, then connection to the problem.',
        'Add references while writing, not at the end.',
      ],
      analysis: [
        'Separate description of evidence from interpretation.',
        'Compare findings and test each hypothesis against supporting and conflicting evidence.',
        'State data limitations and avoid unsourced figures.',
      ],
      review: [
        'For each paragraph: does it serve the problem? is its claim supported?',
        'Look for long sentences, inconsistent terms, and uncited quotations.',
        'Read the text aloud before submission.',
      ],
      conclusion: [
        'Restate the problem without copying the introduction.',
        'Summarise findings, evaluate hypotheses and answer the question.',
        'Add limitations and perspectives without new sources or data.',
      ],
    },
  };

  const languageBlocks = blocks[language];
  const step = request.step;
  const lines = (languageBlocks[step] ?? languageBlocks.understand).map((line) =>
    line.replace('{title}', request.project.title),
  );
  const note = request.note?.trim();
  const header =
    language === 'ar'
      ? `**توجيه تجريبي لمرحلة «${step}»**`
      : language === 'fr'
        ? `**Accompagnement démo — étape « ${step} »**`
        : `**Demo guidance — stage “${step}”**`;
  const content = [
    DISCLAIMER[language],
    '',
    header,
    note ? `\n**${noteLabel[language]}:** ${note.slice(0, 300)}` : '',
    ...lines.map((line) => `- ${line}`),
  ]
    .filter(Boolean)
    .join('\n');

  return {
    content,
    demo: true,
    provider: 'local-demo',
    model: 'template',
  };
}
