import React from 'react';
import { Composition, Still } from 'remotion';
import { QuizReel, reelFrames, type ReelProps } from './QuizReel.tsx';
import { Pin, type PinProps } from './Pin.tsx';

const sampleReel: ReelProps = {
  hook: '5 questions your partner has to answer (no both allowed)',
  slides: ['Sunrise hike or sleep in till noon?', 'Cook together or order in?', 'Road trip or plane ticket?', 'Love letter or voice note?', 'First dance or first kiss, which do you remember better?'],
  endCard: 'Play it on two phones: nodtwice.com',
  label: 'Send this to your partner',
  music: null,
};
const samplePin: PinProps = { title: '30 questions for Valentine\u2019s night in', lines: ['What small thing reliably improves your day?', 'What\u2019s something you\u2019re proud of that you rarely mention?', 'Send me a message later today that only I would understand.'], footer: 'nodtwice.com · free couples game for two phones' };

export const Root: React.FC = () => (
  <>
    <Composition id="QuizReel" component={QuizReel} width={1080} height={1920} fps={30}
      durationInFrames={reelFrames(sampleReel.slides.length)} defaultProps={sampleReel}
      calculateMetadata={({ props }) => ({ durationInFrames: reelFrames(props.slides.length) })} />
    <Still id="Pin" component={Pin} width={1000} height={1500} defaultProps={samplePin} />
  </>
);
