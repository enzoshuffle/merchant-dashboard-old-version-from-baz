
import { useState, useCallback } from 'react';

interface LoadingStage {
  stage: string;
  progress: number;
}

export const useLoadingProgress = () => {
  const [loadingState, setLoadingState] = useState<LoadingStage>({
    stage: 'Initializing...',
    progress: 0
  });

  const updateProgress = useCallback((stage: string, progress: number) => {
    setLoadingState({ stage, progress });
  }, []);

  const resetProgress = useCallback(() => {
    setLoadingState({ stage: 'Initializing...', progress: 0 });
  }, []);

  return {
    loadingState,
    updateProgress,
    resetProgress
  };
};
