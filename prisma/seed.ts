import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  // Event metadata - use createMany for idempotency
  const existingEvent = await prisma.eventMetadata.findFirst();
  if (!existingEvent) {
    await prisma.eventMetadata.create({
      data: {
        conferenceName: "Yale Education Leadership Conference",
        conferenceDate: "Friday, April 24",
        location: "Evans Hall, Yale School of Management",
        address: "165 Whitney Ave, New Haven, CT",
        generalDescription:
          "A convening for educators, policymakers, researchers, school leaders, and adjacent education professionals to discuss the future of education.",
      },
    });
  }

  // Keynotes
  const keynoteNames = ["Eli Luberoff", "Dr. Warren G. Morgan II"];
  for (const name of keynoteNames) {
    const exists = await prisma.keynote.findFirst({ where: { speakerName: name } });
    if (!exists) {
      await prisma.keynote.create({
        data:
          name === "Eli Luberoff"
            ? { speakerName: "Eli Luberoff", title: "Desmos CEO", organization: "Desmos" }
            : {
                speakerName: "Dr. Warren G. Morgan II",
                title: "CEO of the Cleveland Metropolitan School District",
                organization: "Cleveland Metropolitan School District",
              },
      });
    }
  }

  // Sessions
  const sessionData = [
    {
      title: "The State Government's Role in Education Policy",
      description:
        "A session focused on how state-level education leaders can shape equitable, future-ready policy and help K-12 systems innovate.",
    },
    {
      title: "What the US Can Learn from International Education",
      description:
        "A session exploring what the U.S. can learn from global education models and how those ideas might reshape learning domestically.",
    },
    {
      title: "AI-Driven Learning: The Future of Education?",
      description:
        "A session on how AI can elevate human-centered learning while also presenting risks and tradeoffs in the student experience.",
    },
    {
      title: "The Neurodivergent Classroom: Designing Learning for Every Brain",
      description:
        "A session on designing classrooms and systems that better support neurodiverse learners through inclusive practices.",
    },
    {
      title: "Filling the Gap: Cross-Sector Collaboration to Enhance K-12 Education",
      description:
        "A session on how public education systems, nonprofits, and private-sector partners can collaborate to improve student support and outcomes.",
    },
    {
      title: "Leading Without Leadership Titles",
      description:
        "A session about how educators and advocates can create meaningful change without formal authority or official leadership roles.",
    },
  ];
  for (const s of sessionData) {
    const exists = await prisma.session.findFirst({ where: { title: s.title } });
    if (!exists) await prisma.session.create({ data: s });
  }

  // Tags
  const tagNames = [
    "Higher Ed",
    "K-12",
    "Policy",
    "AI / EdTech",
    "Neurodiversity",
    "Nonprofit",
    "New England",
    "Yale-adjacent",
    "Alumni",
    "Group Leader",
  ];
  for (const name of tagNames) {
    await prisma.tag.upsert({
      where: { name },
      create: { name },
      update: {},
    });
  }

  console.log("Seeded: event metadata, keynotes, sessions, tags");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
