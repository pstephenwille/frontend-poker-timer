import { useRef } from 'react';
import { GameEngineContext, usePokerGameEngine } from './game-engine';
import airHornSound from './sounds/air-horn.mp3';
import jackpotWinnerSound from './sounds/jackpot-winner.mp3';

export function GameProvider({ children }: { children: React.ReactNode }) {
  const levelEndAudioRef = useRef<HTMLAudioElement>(null);
  const breakEndAudioRef = useRef<HTMLAudioElement>(null);
  const game = usePokerGameEngine({ levelEndAudioRef, breakEndAudioRef });

  return (
    <GameEngineContext.Provider value={game}>
      <audio ref={levelEndAudioRef} src={jackpotWinnerSound} preload="auto" />
      <audio ref={breakEndAudioRef} src={airHornSound} preload="auto" />
      {children}
    </GameEngineContext.Provider>
  );
}
