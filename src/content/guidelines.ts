import type { ResearchLanguage } from '@shared/academic';

export interface GuidelineSection {
  id: string;
  title: string;
  summary: string;
  points: string[];
  tip: string;
  links?: Array<{ label: string; url: string }>;
}

export interface GuidelineSource {
  name: string;
  description: string;
  url: string;
}

export interface GuidelineContent {
  sections: GuidelineSection[];
  sources: GuidelineSource[];
  checklist: string[];
}

export const guidelinesContent: Record<ResearchLanguage, GuidelineContent> = {
  ar: {
    sections: [
      {
        id: 'topic',
        title: 'اختيار الموضوع وصياغة الإشكالية',
        summary:
          'الموضوع الجيد ليس واسعاً ولا غامضاً؛ هو سؤال محدّد يمكن البحث فيه ضمن وقت وإمكانات معقولة.',
        points: [
          'اقرأ العنوان وحدد الكلمات المفتاحية والمفاهيم التي تحتاج إلى تعريف.',
          'قيّد الموضوع بمجال أو فترة زمنية أو فئة أو مكان محدد.',
          'صُغ سؤالاً رئيسياً واحداً، ثم أسئلة فرعية لا تزيد عن ثلاثة.',
          'تأكد أن السؤال يقبل البحث: هل توجد مصادر أو بيانات يمكن الوصول إليها؟',
          'تجنب الأسئلة التي تتضمن حكم قيم مسبق أو إجابة واضحة.',
        ],
        tip: 'اختبار سريع: إذا لم تستطع شرح فكرتك في جملتين واضحتين، فالإشكالية تحتاج تضييقاً أكثر.',
      },
      {
        id: 'structure',
        title: 'هيكل العمل الأكاديمي',
        summary:
          'لكل نوع عمل بنية مختلفة قليلاً، لكن المنطق واحد: مقدمة تطرح المشكلة، متن يحللها، خاتمة تجيب عنها.',
        points: [
          'المقدمة: سياق، تحديد الموضوع، إشكالية، فرضيات، أهمية، منهج، إعلان الخطة.',
          'المتن: فصول مترابطة، كل فصل يخدم الإشكالية ولا يكرر غيره.',
          'الخاتمة: خلاصة النتائج، التحقق من الفرضيات، الإجابة، الحدود والآفاق.',
          'لا تضع مراجع جديدة أو أفكاراً غير مذكورة في المتن داخل الخاتمة.',
          'ضبط التنسيق والعناوين والفهارس يمكن أن يكون آخر خطوة، لكن لا تهمله.',
        ],
        tip: 'اكتب جملة واحدة لكل فصل: ماذا سيقدم هذا الفصل للإجابة عن الإشكالية؟',
      },
      {
        id: 'method',
        title: 'المنهجية والأدلة',
        summary:
          'المنهج ليس تسمية تُضاف في المقدمة؛ هو الطريقة التي تحصل بها على الأدلة وتفسرها.',
        points: [
          'اختر المنهج بحسب طبيعة السؤال: وصفي، تحليلي، مقارن، ميداني أو تجريبي.',
          'فرّق بين المصدر الأولي (بياناتك أو وثائق مباشرة) والمصدر الثانوي (دراسات سابقة).',
          'عند استخدام عينة أو استبيان، اشرح أداة الجمع وحدودها.',
          'افصل الوصف «ما وجدته» عن التفسير «ما يعنيه» والاستنتاج العام.',
          'لا تعمّم نتائج عينة صغيرة، ولا تخلط بين الارتباط والسببية.',
        ],
        tip: 'لكل نتيجة مهمة، اكتب في جدول: الدليل، تفسيرك، وعلاقته بالفرضية.',
      },
      {
        id: 'references',
        title: 'المراجع والنزاهة الأكاديمية',
        summary:
          'التوثيق الجيد يجعل عملك قابلاً للتحقق. المرجع غير المتحقق منه أخطر من غياب المرجع.',
        points: [
          'سجّل بيانات المصدر كاملة: المؤلف، العنوان، السنة، الناشر أو الرابط.',
          'استخدم علامات الاقتباس للنقل الحرفي، وأشر إلى الصفحة عند الإمكان.',
          'لا تنسب إلى مصدر ما لم تقرأه، ولا تخترع رابطاً أو رقماً أو اقتباساً.',
          'وحّد نمط التوثيق المطلوب في مؤسستك (APA، MLA، أو غيرها).',
          'تحقق من المراجع المولّدة آلياً ومن الروابط قبل التسليم.',
        ],
        tip: 'رتّب مراجعك أولاً بأول داخل أداة المراجع، وعلّم كل مصدر تحققت منه فعلياً.',
      },
      {
        id: 'writing',
        title: 'الكتابة والمراجعة',
        summary:
          'المسودة الأولى لا تحتاج أن تكون مثالية. الأهم أن يكون التحرير منفصلاً عن مرحلة توليد الأفكار.',
        points: [
          'اكتب الفكرة الأساسية للفقرة في جملة، ثم ادعمها بدليل، ثم فسّرها.',
          'استخدم روابط منطقية واضحة، واحذف الجمل التي لا تخدم الإشكالية.',
          'اقرأ النص بصوت مرتفع لكشف الجمَل الطويلة والغامضة.',
          'راجع توحيد المصطلحات والعناوين وعلامات الترقيم في نهاية العمل.',
          'اطلب مراجعة من زميل، لكن لا تسمح له بإعادة كتابة عملك بدلاً عنك.',
        ],
        tip: 'اترك النص يوماً كاملاً قبل آخر مراجعة؛ ستلاحظ الأخطاء بسهولة أكبر.',
      },
      {
        id: 'ai',
        title: 'استخدام الذكاء الاصطناعي بمسؤولية',
        summary:
          'الأدوات الذكية مفيدة للتخطيط والمراجعة، لكنها ليست بديلاً عن قراءة المصادر ولا عن التفكير.',
        points: [
          'استخدم المساعد للأسئلة والهياكل والتخطيط، لا لإنتاج العمل كاملاً.',
          'تحقق من كل حقيقة أو رقم أو مرجع يقترحه أي نظام ذكاء اصطناعي.',
          'لا ترسل بيانات شخصية أو وثائق غير منشورة إلى أدوات غير موثوقة.',
          'اتبع قواعد مؤسستك بشأن الإفصاح عن استخدام الأدوات الذكية.',
          'تبقى المسؤولية الأكاديمية للأخطاء أو الانتحال عليك وحدك.',
        ],
        tip: 'اسأل نفسك: هل أستطيع شرح كل جملة في عملي والدفاع عنها؟',
      },
    ],
    sources: [
      {
        name: 'ASJP',
        description: 'المنصة الجزائرية للدوريات العلمية: ابحث عن مقالات حقيقية وقابلة للتحقق.',
        url: 'https://www.asjp.cerist.dz',
      },
      {
        name: 'Google Scholar',
        description: 'محرك بحث أكاديمي للدراسات والاقتباسات. تحقق من النسخة الكاملة للمصدر.',
        url: 'https://scholar.google.com',
      },
      {
        name: 'OpenAlex',
        description: 'فهرس مفتوح للأعمال البحثية والمؤلفين والمؤسسات.',
        url: 'https://openalex.org',
      },
    ],
    checklist: [
      'عنوان محدد وإشكالية واضحة',
      'فرضيات ومرتبطة بالإشكالية',
      'مقدمة تعلن المنهج والخطة',
      'فصول مترابطة بلا تكرار',
      'خاتمة تجيب عن السؤال',
      'مراجع حقيقية ومتحقق منها',
      'توثيق موحد وعلامات اقتباس للاقتباسات',
      'مراجعة لغوية وأكاديمية أخيرة',
    ],
  },
  fr: {
    sections: [
      {
        id: 'topic',
        title: 'Choisir le sujet et formuler la problématique',
        summary:
          'Un bon sujet n’est ni vague ni trop vaste : c’est une question précise, réalisable dans le temps et avec les moyens disponibles.',
        points: [
          'Repérez les mots-clés du titre et les concepts à définir.',
          'Délimitez le sujet par un terrain, une période, une population ou un lieu.',
          'Formulez une question principale, puis deux ou trois sous-questions au maximum.',
          'Vérifiez que des sources ou données accessibles permettent d’y répondre.',
          'Évitez les questions de jugement de valeur ou dont la réponse est déjà contenue.',
        ],
        tip: 'Test rapide : si vous ne pouvez pas expliquer votre idée en deux phrases claires, la problématique doit être resserrée.',
      },
      {
        id: 'structure',
        title: 'Structure d’un travail académique',
        summary:
          'Chaque type de travail a ses nuances, mais la logique reste la même : une introduction pose le problème, le corps l’analyse, la conclusion y répond.',
        points: [
          'Introduction : contexte, délimitation, problématique, hypothèses, intérêt, méthode, plan.',
          'Développement : chapitres liés ; chaque chapitre sert la problématique sans répéter les autres.',
          'Conclusion : synthèse des résultats, vérification des hypothèses, réponse, limites et perspectives.',
          'N’introduisez pas de source ou d’idée nouvelle dans la conclusion.',
          'Soignez titres, index et mise en page, même si cela vient en dernier.',
        ],
        tip: 'Résumez chaque chapitre en une phrase : qu’apporte-t-il à la réponse finale ?',
      },
      {
        id: 'method',
        title: 'Méthodologie et preuves',
        summary:
          'La méthode n’est pas une étiquette dans l’introduction : c’est la manière d’obtenir et d’interpréter vos preuves.',
        points: [
          'Choisissez la méthode selon la question : descriptive, analytique, comparative, de terrain ou expérimentale.',
          'Distinguez sources primaires (vos données ou documents directs) et secondaires (études existantes).',
          'Pour un échantillon ou un questionnaire, expliquez l’outil et ses limites.',
          'Séparez la description (« ce que j’observe ») de l’interprétation et de la généralisation.',
          'Ne généralisez pas un petit échantillon et ne confondez pas corrélation et causalité.',
        ],
        tip: 'Pour chaque résultat clé, notez dans un tableau : preuve, interprétation, lien avec l’hypothèse.',
      },
      {
        id: 'references',
        title: 'Références et intégrité académique',
        summary:
          'Une bonne documentation rend votre travail vérifiable. Une référence non vérifiée est plus risquée qu’une référence absente.',
        points: [
          'Notez toutes les données : auteur, titre, année, éditeur ou lien.',
          'Utilisez des guillemets pour toute citation directe et indiquez la page si possible.',
          'N’attribuez rien à une source que vous n’avez pas lue ; n’inventez ni lien, ni chiffre, ni citation.',
          'Respectez le style de citation exigé par votre établissement (APA, MLA, etc.).',
          'Vérifiez les références générées automatiquement et les liens avant la remise.',
        ],
        tip: 'Ajoutez vos sources au fil de la lecture et marquez chaque référence réellement vérifiée.',
      },
      {
        id: 'writing',
        title: 'Rédaction et relecture',
        summary:
          'Un premier brouillon n’a pas besoin d’être parfait. Séparez la génération des idées de la phase d’édition.',
        points: [
          'Une idée par paragraphe : affirmation, preuve, interprétation.',
          'Utilisez des transitions explicites et supprimez ce qui ne sert pas la problématique.',
          'Lisez à voix haute pour repérer les phrases longues ou ambiguës.',
          'Harmonisez terminologie, titres et ponctuation à la fin.',
          'Demandez une relecture à un pair, sans lui laisser réécrire votre travail.',
        ],
        tip: 'Laissez le texte reposer une journée avant la dernière relecture : les erreurs sont plus visibles.',
      },
      {
        id: 'ai',
        title: 'Utiliser l’IA de façon responsable',
        summary:
          'Les outils d’IA aident à planifier et relire, mais ne remplacent ni la lecture des sources ni votre réflexion.',
        points: [
          'Utilisez l’assistant pour les questions, plans et structures, non pour produire le travail entier.',
          'Vérifiez chaque fait, chiffre ou référence proposé par un système d’IA.',
          'N’envoyez pas de données personnelles ou de documents non publics à des outils non fiables.',
          'Suivez les règles de votre établissement sur la déclaration des outils d’IA.',
          'La responsabilité académique des erreurs et du plagiat reste la vôtre.',
        ],
        tip: 'Demandez-vous : puis-je expliquer et défendre chaque phrase de mon travail ?',
      },
    ],
    sources: [
      {
        name: 'ASJP',
        description: 'Plateforme algérienne de revues scientifiques : articles réels et vérifiables.',
        url: 'https://www.asjp.cerist.dz',
      },
      {
        name: 'Google Scholar',
        description: 'Moteur de recherche académique. Vérifiez toujours la version complète de la source.',
        url: 'https://scholar.google.com',
      },
      {
        name: 'OpenAlex',
        description: 'Index ouvert des travaux, auteurs et institutions de recherche.',
        url: 'https://openalex.org',
      },
    ],
    checklist: [
      'Sujet délimité et problématique claire',
      'Hypothèses liées à la problématique',
      'Introduction annonçant méthode et plan',
      'Chapitres cohérents sans répétitions',
      'Conclusion répondant à la question',
      'Sources réelles et vérifiées',
      'Citations entre guillemets et style cohérent',
      'Dernière relecture linguistique et académique',
    ],
  },
  en: {
    sections: [
      {
        id: 'topic',
        title: 'Choosing a topic and framing the research problem',
        summary:
          'A good topic is neither vague nor too broad: it is a precise question that can be researched with the time and resources available.',
        points: [
          'Identify the title’s keywords and the concepts that need defining.',
          'Narrow the topic by field, period, population or place.',
          'Write one main question and no more than three sub-questions.',
          'Check that accessible sources or data can actually answer the question.',
          'Avoid questions built on value judgements or containing their own answer.',
        ],
        tip: 'Quick test: if you cannot explain your idea in two clear sentences, narrow the research problem further.',
      },
      {
        id: 'structure',
        title: 'Structure of academic work',
        summary:
          'Each work type has nuances, but the logic is the same: an introduction poses the problem, the body analyses it, and the conclusion answers it.',
        points: [
          'Introduction: context, scope, research problem, hypotheses, relevance, method and outline.',
          'Body: linked chapters; each serves the problem without repeating the others.',
          'Conclusion: findings, hypothesis evaluation, answer, limitations and perspectives.',
          'Do not introduce new sources or ideas in the conclusion.',
          'Polish titles, contents and layout, even if you leave that for last.',
        ],
        tip: 'Summarise each chapter in one sentence: what does it contribute to the final answer?',
      },
      {
        id: 'method',
        title: 'Methodology and evidence',
        summary:
          'Method is not a label in the introduction; it is how you obtain and interpret your evidence.',
        points: [
          'Choose a method that fits the question: descriptive, analytical, comparative, field or experimental.',
          'Distinguish primary sources (your data or direct documents) from secondary sources (existing studies).',
          'For a sample or survey, explain the instrument and its limitations.',
          'Separate description (“what I found”) from interpretation and generalisation.',
          'Do not generalise from a small sample or confuse correlation with causation.',
        ],
        tip: 'For every key result, record in a table: evidence, your interpretation, and its relation to the hypothesis.',
      },
      {
        id: 'references',
        title: 'References and academic integrity',
        summary:
          'Good referencing makes your work verifiable. An unverified reference is riskier than a missing one.',
        points: [
          'Record full source details: author, title, year, publisher or URL.',
          'Use quotation marks for direct quotations and cite the page where possible.',
          'Never attribute anything to a source you have not read; never invent a link, figure or quotation.',
          'Follow the citation style required by your institution (APA, MLA, etc.).',
          'Check AI-generated references and links before submission.',
        ],
        tip: 'Add sources to the reference manager as you read, and mark each one you have actually verified.',
      },
      {
        id: 'writing',
        title: 'Writing and review',
        summary:
          'A first draft need not be perfect. Keep idea generation separate from editing.',
        points: [
          'One idea per paragraph: claim, evidence, interpretation.',
          'Use explicit transitions and delete anything that does not serve the research problem.',
          'Read aloud to catch long or ambiguous sentences.',
          'Harmonise terminology, headings and punctuation at the end.',
          'Ask a peer for feedback, but do not let them rewrite your work.',
        ],
        tip: 'Leave the text for a day before the final review; errors become easier to see.',
      },
      {
        id: 'ai',
        title: 'Using AI responsibly',
        summary:
          'AI tools help with planning and review, but they do not replace reading sources or your own reasoning.',
        points: [
          'Use the assistant for questions, outlines and planning, not to produce the whole assignment.',
          'Verify every fact, figure or reference suggested by any AI system.',
          'Do not send personal data or unpublished documents to untrusted tools.',
          'Follow your institution’s rules on disclosing AI tool use.',
          'Academic responsibility for errors or plagiarism remains yours.',
        ],
        tip: 'Ask yourself: can I explain and defend every sentence in my work?',
      },
    ],
    sources: [
      {
        name: 'ASJP',
        description: 'Algerian scientific journals platform: real, verifiable articles.',
        url: 'https://www.asjp.cerist.dz',
      },
      {
        name: 'Google Scholar',
        description: 'Academic search engine. Always verify the full version of a source.',
        url: 'https://scholar.google.com',
      },
      {
        name: 'OpenAlex',
        description: 'Open index of research works, authors and institutions.',
        url: 'https://openalex.org',
      },
    ],
    checklist: [
      'Narrow topic and clear research problem',
      'Hypotheses linked to the problem',
      'Introduction announcing method and outline',
      'Coherent chapters without repetition',
      'Conclusion answering the question',
      'Real, verified sources',
      'Consistent citation style and quotation marks',
      'Final language and academic review',
    ],
  },
};
