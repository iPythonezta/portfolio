// Client reviews, copied verbatim from the public Fiverr profile (fiverr.com/huzaifa_blogger).
// Summary numbers as shown on the profile when collected (Dec 2026). Update both together.

export const fiverrSummary = {
  url: "https://www.fiverr.com/huzaifa_blogger",
  rating: 4.9,
  count: 56,
  stars: [
    { stars: 5, count: 52 },
    { stars: 4, count: 4 },
    { stars: 3, count: 0 },
    { stars: 2, count: 0 },
    { stars: 1, count: 0 },
  ],
  breakdown: [
    { label: "Seller communication", value: 5 },
    { label: "Quality of delivery", value: 4.9 },
    { label: "Value of delivery", value: 4.7 },
  ],
};

// avatar: the client's Fiverr profile photo (public/media/reviewers); clients without one get a lettered avatar.
export type Review = { user: string; country: string; text: string; repeat?: boolean; avatar?: string };

export const reviews: Review[] = [
  {
    user: "apptrip",
    avatar: "/media/reviewers/apptrip.jpg",
    country: "Malaysia",
    text: "Had the pleasure of working with Azhar recently, and I must say—this guy is a perfectionist in the best way possible. He goes through every single line of code with laser-sharp attention to detail, refining and optimizing it over and over until it runs flawlessly. No glitches, no hiccups—just smooth, efficient code that does exactly what it’s supposed to do. What really sets Azhar apart is his commitment to quality. He doesn’t cut corners and makes sure everything is bug-free before delivery. On top of that, he went the extra mile by providing an additional version of the code for another platform—without even being asked! That alone made the whole project even more valuable. If you need a dedicated, skilled coder who truly knows his craft, Azhar is your guy. 100% worth the investment in terms of time, money, and results. Highly recommended!",
  },
  {
    user: "vegetaswan",
    avatar: "/media/reviewers/vegetaswan.jpg",
    country: "United Kingdom",
    text: "Absolutely impressed with the work Huzaifa did on my AI web app. React, Django - this guy knows his stuff, and he works fast! It was like he could read my mind, delivering exactly what I wanted. And his communication? Top-tier. No confusing jargon, just clear, simple updates. Huzaifa was a breeze to work with, and I couldn't be happier with the result. If you need a coder who gets it done right and quick, don't pass him by. Brilliant job, Huzaifa!",
  },
  {
    user: "ineedsomeofthat",
    avatar: "/media/reviewers/ineedsomeofthat.jpg",
    country: "United States",
    repeat: true,
    text: "He has created me an app this is beyond belief, doing exactly what I wanted it to do. He has opened up my imagination of what can be done with his skillset, the possibilities seem endless. He's a beast and I highly reccomend!",
  },
  {
    user: "floridatrail200",
    avatar: "/media/reviewers/floridatrail200.jpg",
    country: "United States",
    text: "Huzaifa is absolutely phenomenal!!! I plan on working with him in the future on all my coding projects. He went above and beyond to take my idea and help bring it to reality. He was approachable, very clear in explanations, and very prompt. He would send videos for clarity which was great. If there were bugs or features that needed updated, he took care of it promptly. I recommend him to anyone looking build a great application in Python and other platforms.",
  },
  {
    user: "marcoleckbert",
    avatar: "/media/reviewers/marcoleckbert.jpg",
    country: "Spain",
    text: "Working with him has been absolutely impressive. He's incredibly skilled, knows exactly what he's doing, and is very attentive to your needs. He adapts quickly, delivers outstanding results, and the communication is top-notch. I’ll definitely keep working with him in the future. Highly recommended!",
  },
  {
    user: "dominiclacroix",
    country: "Canada",
    repeat: true,
    text: "The product was as promised and within a good time frame. He tweaked extra features as the project moved along, and he was a good sport about it. Highly recommended.",
  },
  {
    user: "treydriver",
    country: "United States",
    text: "Huzaifa Azhar delivered EXCEPTIONALLY on my software development project. His code expertise and professionalism ensured a bug-free result 😊! Working with him was a breeze, thanks to his deep understanding of the project, excellent communication skills, and politeness. Highly recommend!",
  },
];
