import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/**
 * Deux aventuriers, des quêtes déjà écrites.
 * Objectif : qu'un étudiant qui rate son inscription puisse quand même
 * se connecter et voir des données à l'écran. Rejouable sans casse.
 */
const PASSWORD = "quete2024";

const inDays = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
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

  await prisma.task.deleteMany({ where: { userId: { in: [aria.id, bjorn.id] } } });

  await prisma.task.createMany({
    data: [
      {
        title: "Livrer le colis au moulin",
        description: "Le meunier attend sa farine avant la nuit.",
        difficulty: "EASY",
        dueDate: inDays(2),
        tags: JSON.stringify(["village", "livraison"]),
        done: false,
        userId: aria.id,
      },
      {
        title: "Nettoyer la cave de l'auberge",
        description: "Des rats, beaucoup de rats.",
        difficulty: "NORMAL",
        dueDate: inDays(5),
        tags: JSON.stringify(["auberge"]),
        done: false,
        userId: aria.id,
      },
      {
        title: "Escorter la caravane jusqu'au col",
        difficulty: "HARD",
        dueDate: inDays(9),
        tags: JSON.stringify(["route", "escorte", "or"]),
        done: false,
        userId: aria.id,
      },
      {
        title: "Terrasser le dragon de la Cendre",
        description: "Prévoir une potion de résistance au feu. Deux, plutôt.",
        difficulty: "EPIC",
        dueDate: inDays(21),
        tags: JSON.stringify(["dragon", "légende"]),
        done: false,
        userId: aria.id,
      },
      {
        title: "Récupérer l'épée chez le forgeron",
        difficulty: "EASY",
        tags: JSON.stringify(["village"]),
        done: true,
        userId: aria.id,
      },
      {
        title: "Cartographier la forêt du Nord",
        description: "Trois clairières manquent encore sur la carte.",
        difficulty: "NORMAL",
        dueDate: inDays(7),
        tags: JSON.stringify(["exploration"]),
        done: false,
        userId: bjorn.id,
      },
    ],
  });

  const total = await prisma.task.count();
  console.log(`✅  Seed terminé : 2 aventuriers, ${total} quêtes. Mot de passe : ${PASSWORD}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
