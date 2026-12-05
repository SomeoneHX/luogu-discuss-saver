import about from "./about.md?raw";
import contact from "./contact.md?raw";
import privacy from "./privacy.md?raw";
import takedown from "./takedown.md?raw";
import terms from "./terms.md?raw";

export type DocPage = {
  slug: string;
  title: string;
  content: string;
};

/** 底栏 / 站内链接用的静态页；新增页面时在这里登记即可被路由命中。 */
export const DOC_PAGES: Record<string, DocPage> = {
  about: { slug: "about", title: "关于", content: about },
  takedown: { slug: "takedown", title: "删除政策", content: takedown },
  terms: { slug: "terms", title: "用户协议", content: terms },
  privacy: { slug: "privacy", title: "隐私政策", content: privacy },
  contact: { slug: "contact", title: "联系我们", content: contact },
};
