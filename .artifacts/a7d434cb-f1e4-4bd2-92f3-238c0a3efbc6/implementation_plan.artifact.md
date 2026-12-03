# Refactor GameConstants.ts into Modular Game Data Files

Break down the monolithic 1,300+ line `GameConstants.ts` file into modular, game-specific data files and a centralized global constants/types file. This improves maintainability, organization, and ease of future upgrades.

## User Review Required

> [!IMPORTANT]
> No functional changes or game logic modifications will be made. This is a pure code organization and refactoring task to separate static data into dedicated files.

## Proposed Changes

### [Component Name] student-dashboard/games

#### [NEW] [GameTypes.ts](file:///C:/Users/Administrator/EduEaz/components/student-dashboard/games/GameTypes.ts)
- Contains global shared types and UI constants (`GameMode`, `GAME_BG`, `REMARKS`, `WRONG_REMARKS`, `PEN_COLORS`).

#### [NEW] [QuizData.ts](file:///C:/Users/Administrator/EduEaz/components/student-dashboard/games/QuizData.ts)
- Contains `QUIZ_DATA`.

#### [NEW] [WordData.ts](file:///C:/Users/Administrator/EduEaz/components/student-dashboard/games/WordData.ts)
- Contains `WORD_DATA`.

#### [NEW] [ScrambleData.ts](file:///C:/Users/Administrator/EduEaz/components/student-dashboard/games/ScrambleData.ts)
- Contains `SCRAMBLE_DATA` and `MEMORY_EMOJIS`.

#### [NEW] [WritingData.ts](file:///C:/Users/Administrator/EduEaz/components/student-dashboard/games/WritingData.ts)
- Contains `WRITING_DATA`.

#### [NEW] [MathSprintData.ts](file:///C:/Users/Administrator/EduEaz/components/student-dashboard/games/MathSprintData.ts)
- Contains `MathQuestion` interface and `MATH_SPRINT_DATA`.

#### [NEW] [SpellingData.ts](file:///C:/Users/Administrator/EduEaz/components/student-dashboard/games/SpellingData.ts)
- Contains `SpellingWord` interface and `SPELLING_WORDS_POOL`.

#### [DELETE] [GameConstants.ts](file:///C:/Users/Administrator/EduEaz/components/student-dashboard/games/GameConstants.ts)
- Replaced by `GameTypes.ts` and individual data files.

#### [MODIFY] Game Components & Router
- Update imports in:
  - [app/student-dashboard/games.tsx](file:///C:/Users/Administrator/EduEaz/app/student-dashboard/games.tsx)
  - [IdiomGame.tsx](file:///C:/Users/Administrator/EduEaz/components/student-dashboard/games/IdiomGame.tsx)
  - [MathSprintGame.tsx](file:///C:/Users/Administrator/EduEaz/components/student-dashboard/games/MathSprintGame.tsx)
  - [QuizGame.tsx](file:///C:/Users/Administrator/EduEaz/components/student-dashboard/games/QuizGame.tsx)
  - [ScrambleGame.tsx](file:///C:/Users/Administrator/EduEaz/components/student-dashboard/games/ScrambleGame.tsx)
  - [SpellingBeeGame.tsx](file:///C:/Users/Administrator/EduEaz/components/student-dashboard/games/SpellingBeeGame.tsx)
  - [WordHuntGame.tsx](file:///C:/Users/Administrator/EduEaz/components/student-dashboard/games/WordHuntGame.tsx)
  - [WritingGame.tsx](file:///C:/Users/Administrator/EduEaz/components/student-dashboard/games/WritingGame.tsx)

## Verification Plan

### Automated Tests
- Run TypeScript type check / build to verify no broken imports or missing types.

### Manual Verification
- Verify that student dashboard mini-games load correctly and all datasets resolve properly.
