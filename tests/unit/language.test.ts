import { describe, expect, it } from "vitest";

import {
  assessLanguage,
  isEnglishText,
  LANGUAGE_GUARD_MESSAGE,
  MIN_LATIN_LETTER_RATIO,
  MIN_STOPWORD_RATIO,
} from "@/core/parsing/language";

/** Synthetic English resume (no real person or employer). */
const ENGLISH_RESUME = [
  "JORDAN AVERY",
  "jordan.avery@example.com | +1 555 0100 | Manchester, UK",
  "",
  "SUMMARY",
  "Analyst with four years of experience turning messy operational data into decisions the leadership team can act on.",
  "",
  "EXPERIENCE",
  "Analyst, Northwind Logistics, 2021 - Present",
  "- Automated a weekly stock report in Python, which saved the team about six hours every week",
  "- Built dashboards in SQL and Power BI for the warehouse managers",
].join("\n");

/** Synthetic English job description, in the voice a real posting uses. */
const ENGLISH_JD =
  "Northwind Logistics is looking for a data analyst to join our operations team. " +
  "You will work with warehouse managers to understand where stock is going missing, " +
  "and you will build the reports that they use each week. " +
  "We are looking for someone who is comfortable with SQL and Python, " +
  "and who can explain what the numbers mean to people who do not work with data. " +
  "Experience with dashboards is helpful but not required.";

const FRENCH_JD =
  "Développeur logiciel senior recherché pour rejoindre notre équipe. " +
  "Vous travaillerez avec les responsables produit afin de concevoir des applications web. " +
  "Une expérience avec les bases de données et les systèmes de gestion est appréciée, " +
  "mais la motivation compte davantage.";

const GERMAN_JD =
  "Wir suchen eine erfahrene Softwareentwicklerin für unser Team. " +
  "Sie arbeiten mit Produktverantwortlichen zusammen, um Webanwendungen zu entwerfen. " +
  "Erfahrung mit Datenbanken ist von Vorteil, aber Motivation ist wichtiger.";

const SPANISH_JD =
  "Buscamos un desarrollador de software con experiencia para unirse a nuestro equipo. " +
  "Trabajará con los responsables de producto para diseñar aplicaciones web. " +
  "Se valora la experiencia con bases de datos, aunque la motivación es más importante.";

const RUSSIAN_JD =
  "Мы ищем опытного разработчика программного обеспечения в нашу команду. " +
  "Вы будете работать с менеджерами по продукту, чтобы проектировать веб-приложения. " +
  "Опыт работы с базами данных приветствуется.";

const CHINESE_JD =
  "我们正在寻找一位有经验的软件开发工程师加入我们的团队。" +
  "您将与产品经理合作设计网页应用。有数据库经验者优先。";

const JAPANESE_JD =
  "経験豊富なソフトウェアエンジニアを募集しています。プロダクトマネージャーと協力してウェブアプリケーションを設計します。";

const ARABIC_JD =
  "نبحث عن مهندس برمجيات ذي خبرة للانضمام إلى فريقنا. ستعمل مع مديري المنتجات لتصميم تطبيقات الويب.";

const HINDI_JD =
  "हम अपनी टीम में शामिल होने के लिए एक अनुभवी सॉफ़्टवेयर इंजीनियर की तलाश कर रहे हैं। आप उत्पाद प्रबंधकों के साथ मिलकर वेब ऐप डिज़ाइन करेंगे।";

describe("assessLanguage — English input", () => {
  it("accepts an English resume", () => {
    const report = assessLanguage(ENGLISH_RESUME);

    expect(report.isEnglish).toBe(true);
    expect(report.reason).toBeNull();
    expect(report.latinLetterRatio).toBe(1);
    expect(report.stopwordRatio).toBeGreaterThanOrEqual(MIN_STOPWORD_RATIO);
    expect(report.letterCount).toBeGreaterThan(0);
    expect(report.tokenCount).toBeGreaterThan(0);
  });

  it("accepts an English job description", () => {
    expect(isEnglishText(ENGLISH_JD)).toBe(true);
  });

  it("counts stopwords regardless of case", () => {
    const report = assessLanguage("The AND of TO is that for it");

    expect(report.tokenCount).toBe(8);
    expect(report.stopwordRatio).toBe(1);
    expect(report.isEnglish).toBe(true);
  });

  it("counts contractions and curly apostrophes as stopwords", () => {
    expect(
      assessLanguage("We don't use it because it isn’t ready").isEnglish,
    ).toBe(true);
    expect(assessLanguage("don't").stopwordRatio).toBe(1);
  });

  it("does not count numbers or punctuation as tokens", () => {
    const report = assessLanguage("2021 - 2024: +1 555 0100 — 40%");

    expect(report.tokenCount).toBe(0);
    expect(report.letterCount).toBe(0);
    expect(report.isEnglish).toBe(false);
    expect(report.reason).toBe("LATIN_RATIO");
  });

  it("accepts accented Latin words inside English text", () => {
    expect(
      assessLanguage("Manage the café Résumé archive for the team").isEnglish,
    ).toBe(true);
  });
});

describe("assessLanguage — non-English input", () => {
  const nonLatin = [
    ["Russian", RUSSIAN_JD],
    ["Chinese", CHINESE_JD],
    ["Japanese", JAPANESE_JD],
    ["Arabic", ARABIC_JD],
    ["Hindi", HINDI_JD],
  ] as const;

  it.each(nonLatin)("rejects %s text as non-Latin script", (_name, text) => {
    const report = assessLanguage(text);

    expect(report.isEnglish).toBe(false);
    expect(report.reason).toBe("LATIN_RATIO");
    expect(report.latinLetterRatio).toBeLessThan(MIN_LATIN_LETTER_RATIO);
    expect(report.letterCount).toBeGreaterThan(0);
  });

  const latinButNotEnglish = [
    ["French", FRENCH_JD],
    ["German", GERMAN_JD],
    ["Spanish", SPANISH_JD],
  ] as const;

  it.each(latinButNotEnglish)(
    "rejects %s text even though its letters are Latin script",
    (_name, text) => {
      const report = assessLanguage(text);

      expect(report.isEnglish).toBe(false);
      expect(report.reason).toBe("STOPWORD_RATIO");
      expect(report.latinLetterRatio).toBeGreaterThanOrEqual(
        MIN_LATIN_LETTER_RATIO,
      );
      expect(report.stopwordRatio).toBeLessThan(MIN_STOPWORD_RATIO);
    },
  );

  it("rejects empty and whitespace-only input", () => {
    for (const text of ["", "   ", "\n\n\t "]) {
      expect(assessLanguage(text).isEnglish).toBe(false);
    }
  });
});

describe("assessLanguage — mixed input", () => {
  it("accepts an English resume with a short passage in another language", () => {
    const mixed = `${ENGLISH_RESUME}\n\nLANGUAGES\nFrench (fluent), Spanish (basic)`;

    expect(assessLanguage(mixed).isEnglish).toBe(true);
  });

  it("rejects a mostly non-Latin resume that keeps English headings", () => {
    const mixed = [
      "简历",
      "姓名: 张三",
      "工作经历",
      "高级软件工程师, 某公司, 2019 - 2023",
      "技能: Python",
    ].join("\n");
    const report = assessLanguage(mixed);

    expect(report.isEnglish).toBe(false);
    expect(report.reason).toBe("LATIN_RATIO");
  });

  it("rejects Latin and Cyrillic text split evenly", () => {
    expect(assessLanguage("Python SQL разработчик команда").reason).toBe(
      "LATIN_RATIO",
    );
  });

  it("accepts exactly 60% Latin letters", () => {
    const report = assessLanguage("the and абвг");

    expect(report.letterCount).toBe(10);
    expect(report.latinLetterRatio).toBeCloseTo(0.6, 12);
    expect(report.isEnglish).toBe(true);
    expect(report.reason).toBeNull();
  });

  it("rejects 50% Latin letters", () => {
    expect(assessLanguage("the and абвгд").reason).toBe("LATIN_RATIO");
  });
});

describe("assessLanguage — thresholds", () => {
  const TECH_TOKENS = [
    "Python",
    "SQL",
    "Docker",
    "AWS",
    "Kubernetes",
    "Terraform",
    "Jenkins",
    "Ansible",
    "Helm",
    "Grafana",
    "Prometheus",
    "Kafka",
    "Redis",
    "Postgres",
    "MongoDB",
    "Nginx",
    "Linux",
    "Ubuntu",
    "Git",
    "Bash",
    "Vim",
    "Emacs",
    "Jira",
  ];

  it("accepts exactly the 8% stopword ratio", () => {
    const report = assessLanguage(["the", "and", ...TECH_TOKENS].join(" "));

    expect(report.tokenCount).toBe(25);
    expect(report.stopwordRatio).toBeCloseTo(MIN_STOPWORD_RATIO, 12);
    expect(report.isEnglish).toBe(true);
    expect(report.reason).toBeNull();
  });

  it("rejects a stopword ratio just below 8%", () => {
    const report = assessLanguage(
      ["the", ...TECH_TOKENS.slice(0, 12)].join(" "),
    );

    expect(report.tokenCount).toBe(13);
    expect(report.stopwordRatio).toBeLessThan(MIN_STOPWORD_RATIO);
    expect(report.reason).toBe("STOPWORD_RATIO");
  });

  it("rejects a keyword list with no stopwords at all", () => {
    expect(assessLanguage(TECH_TOKENS.join(", ")).reason).toBe(
      "STOPWORD_RATIO",
    );
  });

  it("exposes the thresholds from scoring-engine.md §8", () => {
    expect(MIN_LATIN_LETTER_RATIO).toBe(0.6);
    expect(MIN_STOPWORD_RATIO).toBe(0.08);
  });

  it("exposes the user-facing message", () => {
    expect(LANGUAGE_GUARD_MESSAGE).toBe("English only for now");
  });
});
