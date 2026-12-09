import type { Metadata } from "next";
import { Prose } from "@/components/Prose";

export const metadata: Metadata = { title: "Privacy" };

export default function Page() {
  return (
    <Prose title="Privacy">
      <p>Landgrab doesn&apos;t use accounts, ads or third-party trackers.</p>
      <ul>
        <li>A random, signed identifier is stored in a cookie so the game can remember your daily attempt and leaderboard name.</li>
        <li>For each game we store your answers, score and map so the result can be verified and ranked. Wrong answers are also used to find valid answers our lists are missing.</li>
        <li>An optional leaderboard name you choose is shown publicly next to your score.</li>
        <li>Your sound setting and in-progress moves are kept in your browser&apos;s local storage.</li>
      </ul>
      <p>Clearing your cookies starts a new anonymous identity.</p>
    </Prose>
  );
}
