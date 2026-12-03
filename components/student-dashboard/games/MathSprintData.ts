export interface MathQuestion {
  question: string;
  options: string[];
  answer: string;
  level: number;
}

export const MATH_SPRINT_DATA: MathQuestion[] = [
  // Level 1
  { question: "5 + 3 =", options: ["7", "8", "9", "10"], answer: "8", level: 1 },
  { question: "12 - 4 =", options: ["7", "8", "9", "6"], answer: "8", level: 1 },
  { question: "6 + 7 =", options: ["12", "13", "14", "15"], answer: "13", level: 1 },
  { question: "15 - 9 =", options: ["5", "6", "7", "8"], answer: "6", level: 1 },
  { question: "9 + 8 =", options: ["16", "17", "18", "19"], answer: "17", level: 1 },
  { question: "20 - 7 =", options: ["12", "13", "14", "15"], answer: "13", level: 1 },

  // Level 2
  { question: "25 + 18 =", options: ["41", "43", "45", "42"], answer: "43", level: 2 },
  { question: "50 - 22 =", options: ["28", "26", "38", "24"], answer: "28", level: 2 },
  { question: "6 x 8 =", options: ["42", "48", "54", "36"], answer: "48", level: 2 },
  { question: "35 + 45 =", options: ["70", "80", "90", "85"], answer: "80", level: 2 },
  { question: "7 x 5 =", options: ["30", "35", "40", "25"], answer: "35", level: 2 },
  { question: "60 - 25 =", options: ["35", "45", "25", "30"], answer: "35", level: 2 },

  // Level 3
  { question: "12 x 8 =", options: ["86", "92", "96", "108"], answer: "96", level: 3 },
  { question: "72 ÷ 9 =", options: ["6", "7", "8", "9"], answer: "8", level: 3 },
  { question: "11 x 11 =", options: ["111", "121", "131", "141"], answer: "121", level: 3 },
  { question: "84 ÷ 7 =", options: ["11", "12", "13", "14"], answer: "12", level: 3 },
  { question: "9 x 7 =", options: ["56", "63", "72", "54"], answer: "63", level: 3 },
  { question: "100 ÷ 5 =", options: ["15", "20", "25", "30"], answer: "20", level: 3 },

  // Level 4
  { question: "15 x 4 =", options: ["50", "60", "70", "55"], answer: "60", level: 4 },
  { question: "? + 18 = 45", options: ["23", "27", "25", "37"], answer: "27", level: 4 },
  { question: "144 ÷ 12 =", options: ["10", "11", "12", "14"], answer: "12", level: 4 },
  { question: "75 - 38 =", options: ["37", "47", "33", "27"], answer: "37", level: 4 },
  { question: "16 x 3 =", options: ["42", "46", "48", "52"], answer: "48", level: 4 },
  { question: "90 ÷ 6 =", options: ["12", "15", "18", "20"], answer: "15", level: 4 },

  // Level 5
  { question: "3 + 4 x 5 =", options: ["35", "23", "20", "27"], answer: "23", level: 5 },
  { question: "12² (12 x 12) =", options: ["124", "144", "164", "134"], answer: "144", level: 5 },
  { question: "(15 + 25) ÷ 5 =", options: ["6", "8", "10", "12"], answer: "8", level: 5 },
  { question: "25 x 4 - 20 =", options: ["60", "70", "80", "90"], answer: "80", level: 5 },
  { question: "7² + 1 =", options: ["48", "49", "50", "51"], answer: "50", level: 5 },
  { question: "50% of 160 =", options: ["60", "70", "80", "90"], answer: "80", level: 5 },

  // Level 6
  { question: "25% of 200 =", options: ["40", "50", "60", "75"], answer: "50", level: 6 },
  { question: "1/2 + 1/4 =", options: ["2/4", "3/4", "1/6", "2/6"], answer: "3/4", level: 6 },
  { question: "10% of 350 =", options: ["30", "35", "40", "45"], answer: "35", level: 6 },
  { question: "3³ (3 x 3 x 3) =", options: ["9", "18", "27", "81"], answer: "27", level: 6 },
  { question: "75% of 80 =", options: ["50", "55", "60", "65"], answer: "60", level: 6 },
  { question: "0.5 x 40 =", options: ["15", "20", "25", "30"], answer: "20", level: 6 },

  // Level 7
  { question: "Solve for x: 2x = 18", options: ["7", "8", "9", "10"], answer: "9", level: 7 },
  { question: "Solve for x: x + 15 = 42", options: ["27", "25", "32", "23"], answer: "27", level: 7 },
  { question: "Solve for x: 3x - 5 = 10", options: ["3", "4", "5", "6"], answer: "5", level: 7 },
  { question: "Solve for x: 4x / 2 = 12", options: ["4", "5", "6", "8"], answer: "6", level: 7 },
  { question: "Solve for x: 5x + 10 = 35", options: ["4", "5", "6", "7"], answer: "5", level: 7 },
  { question: "Solve for x: 100 - 2x = 60", options: ["15", "20", "25", "30"], answer: "20", level: 7 },

  // Level 8
  { question: "√144 =", options: ["10", "11", "12", "13"], answer: "12", level: 8 },
  { question: "√169 =", options: ["11", "12", "13", "14"], answer: "13", level: 8 },
  { question: "15% of 300 =", options: ["30", "40", "45", "50"], answer: "45", level: 8 },
  { question: "Solve for x: 4x - 8 = 24", options: ["6", "7", "8", "9"], answer: "8", level: 8 },
  { question: "√225 =", options: ["13", "14", "15", "16"], answer: "15", level: 8 },
  { question: "2⁴ (2 x 2 x 2 x 2) =", options: ["8", "12", "16", "32"], answer: "16", level: 8 },

  // Level 9
  { question: "2⁵ =", options: ["16", "24", "32", "64"], answer: "32", level: 9 },
  { question: "√400 =", options: ["15", "20", "25", "30"], answer: "20", level: 9 },
  { question: "30% of 150 =", options: ["35", "40", "45", "50"], answer: "45", level: 9 },
  { question: "Solve for x: 6x + 12 = 48", options: ["5", "6", "7", "8"], answer: "6", level: 9 },
  { question: "3⁴ =", options: ["27", "64", "81", "243"], answer: "81", level: 9 },
  { question: "(8 x 7) + (12 x 3) =", options: ["88", "92", "96", "100"], answer: "92", level: 9 },

  // Level 10
  { question: "log₁₀(100) =", options: ["1", "2", "3", "10"], answer: "2", level: 10 },
  { question: "Solve for x: 5x - 12 = 38", options: ["8", "9", "10", "11"], answer: "10", level: 10 },
  { question: "√169 + 15 =", options: ["25", "27", "28", "30"], answer: "28", level: 10 },
  { question: "2⁶ =", options: ["32", "48", "64", "128"], answer: "64", level: 10 },
  { question: "Solve for x: 3x / 4 = 15", options: ["15", "18", "20", "25"], answer: "20", level: 10 },
  { question: "40% of 250 =", options: ["80", "90", "100", "110"], answer: "100", level: 10 },
];
