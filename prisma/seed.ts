import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/**
 * Deux aventuriers, et un tableau de quêtes déjà rempli.
 *
 * Objectif : qu'un étudiant qui se connecte voie immédiatement les trois vues
 * de l'application, sans avoir rien créé. Des quêtes au tableau, une en cours,
 * deux dans l'historique. Rejouable sans casse.
 */
const PASSWORD = "quete2024";

const ilYAJours = (jours: number) => {
  const date = new Date();
  date.setDate(date.getDate() - jours);
  date.setHours(12, 0, 0, 0);
  return date;
};

async function main() {
  const passwordHash = await bcrypt.hash(PASSWORD, 10);

  const aria = await prisma.user.upsert({
    where: { email: "aria@guilde.fr" },
    update: {},
    create: { email: "aria@guilde.fr", username: "Aria", passwordHash },
  });

  const bjorn = await prisma.user.upsert({
    where: { email: "bjorn@guilde.fr" },
    update: {},
    create: { email: "bjorn@guilde.fr", username: "Bjorn", passwordHash },
  });

  await prisma.task.deleteMany({
    where: { authorId: { in: [aria.id, bjorn.id] } },
  });

  // Au tableau de la guilde : personne ne les a prises.
  await prisma.task.createMany({
    data: [
      {
        title: "Livrer le colis au moulin",
        description: "Le meunier attend sa farine avant la nuit.",
        difficulty: "EASY",
        reward: 15,
        tags: JSON.stringify(["village", "livraison"]),
        authorId: bjorn.id,
      },
      {
        title: "Nettoyer la cave de l'auberge",
        description: "Des rats, beaucoup de rats.",
        difficulty: "NORMAL",
        reward: 40,
        tags: JSON.stringify(["auberge"]),
        authorId: bjorn.id,
      },
      {
        title: "Escorter la caravane jusqu'au col",
        description: "Trois chariots, deux jours de route, une passe mal famée.",
        difficulty: "HARD",
        reward: 120,
        tags: JSON.stringify(["route", "escorte"]),
        authorId: bjorn.id,
      },
      {
        title: "Terrasser le dragon de la Cendre",
        description: "Prévoir une potion de résistance au feu. Deux, plutôt.",
        difficulty: "EPIC",
        reward: 500,
        tags: JSON.stringify(["dragon", "légende"]),
        authorId: aria.id,
      },
      {
        title: "Retrouver le chat de la doyenne",
        description: "Il répond au nom de Brindille, quand ça l'arrange.",
        difficulty: "EASY",
        reward: 5,
        tags: JSON.stringify(["village"]),
        authorId: bjorn.id,
      },
    ],
  });

  // En cours : Aria l'a prise, elle ne l'a pas encore validée.
  await prisma.task.create({
    data: {
      title: "Cartographier la grotte aux échos",
      description: "Trois galeries connues, une quatrième dont personne ne revient.",
      difficulty: "HARD",
      reward: 90,
      tags: JSON.stringify(["exploration", "carte"]),
      authorId: bjorn.id,
      claimedById: aria.id,
    },
  });

  // Dans l'historique d'Aria : prises, puis validées.
  await prisma.task.create({
    data: {
      title: "Réparer la palissade nord",
      description: "Deux planches et un peu de bonne volonté.",
      difficulty: "EASY",
      reward: 10,
      tags: JSON.stringify(["village"]),
      authorId: bjorn.id,
      claimedById: aria.id,
      completedAt: ilYAJours(3),
    },
  });

  await prisma.task.create({
    data: {
      title: "Chasser les gobelins du pont",
      description: "Ils faisaient payer le passage. Plus maintenant.",
      difficulty: "NORMAL",
      reward: 60,
      tags: JSON.stringify(["route", "combat"]),
      authorId: bjorn.id,
      claimedById: aria.id,
      completedAt: ilYAJours(1),
    },
  });

  const total = await prisma.task.count();
  console.log(`\n🌱  Base remplie : 2 aventuriers, ${total} quêtes.`);
  console.log(`   aria@guilde.fr / bjorn@guilde.fr  (mot de passe : ${PASSWORD})`);
  console.log(`   Aria a 1 quête en cours et 2 dans son historique.\n`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
