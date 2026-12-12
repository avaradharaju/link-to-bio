//! Profile shapes and content. The copy comes from `spec/01-links.md`.

use serde::Serialize;

#[derive(Debug, Serialize)]
pub struct Profile {
    pub username: &'static str,
    pub name: &'static str,
    pub bio: &'static str,
    pub location: &'static str,
    pub avatar_url: Option<&'static str>,
    pub groups: &'static [Group],
}

#[derive(Debug, Serialize)]
pub struct Group {
    pub id: &'static str,
    pub title: &'static str,
    pub layout: Layout,
    pub links: &'static [Link],
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Layout {
    Icons,
    Featured,
    Cards,
}

#[derive(Debug, Serialize)]
pub struct Link {
    pub id: &'static str,
    pub title: &'static str,
    pub description: Option<&'static str>,
    pub url: &'static str,
}

pub fn find(username: &str) -> Option<&'static Profile> {
    (username == AVARADHARAJU.username).then_some(&AVARADHARAJU)
}

const fn card(
    id: &'static str,
    title: &'static str,
    url: &'static str,
    description: &'static str,
) -> Link {
    Link {
        id,
        title,
        description: Some(description),
        url,
    }
}

const fn social(id: &'static str, title: &'static str, url: &'static str) -> Link {
    Link {
        id,
        title,
        description: None,
        url,
    }
}

static AVARADHARAJU: Profile = Profile {
    username: "avaradharaju",
    name: "Aravindh Varadharaju",
    bio: "Senior Staff Data Engineer at BILL. I build scalable, governed, AI-ready data platforms.",
    location: "San Jose, California",
    avatar_url: Some("https://github.com/avaradharaju.png"),
    groups: &[
        Group {
            id: "social",
            title: "Find me online",
            layout: Layout::Icons,
            links: &[
                social(
                    "linkedin",
                    "LinkedIn",
                    "https://www.linkedin.com/in/aravindhvaradharaju",
                ),
                social("x", "X", "https://x.com/avaradharaju"),
                social("github", "GitHub", "https://github.com/avaradharaju"),
                social(
                    "instagram",
                    "Instagram",
                    "https://www.instagram.com/aravindh03",
                ),
            ],
        },
        Group {
            id: "featured",
            title: "Featured",
            layout: Layout::Featured,
            links: &[card(
                "mindful-coach",
                "Mindful Coach",
                "https://ai-engineering-challenge-kohl.vercel.app",
                "My first LLM-powered app: an AI wellness coach with four personas, built with Next.js, FastAPI and GPT-5.",
            )],
        },
        Group {
            id: "experience",
            title: "Experience",
            layout: Layout::Cards,
            links: &[
                card(
                    "bill",
                    "Senior Staff Data Engineer at BILL",
                    "https://www.bill.com",
                    "Since 2022. Run the federated Starburst platform on Amazon EKS, enterprise Databricks and the AWS behind the data lake.",
                ),
                card(
                    "shutterfly",
                    "Senior Data Operations Engineer at Shutterfly",
                    "https://www.shutterfly.com",
                    "2015 to 2021. Kept data pipelines and platforms running for six and a half years.",
                ),
                card(
                    "indiana-university",
                    "MS in Computer Science, Indiana University",
                    "https://luddy.iu.edu",
                    "2013 to 2015. Research on digital preservation at the Data to Insight Center.",
                ),
            ],
        },
    ],
};
