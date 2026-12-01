import ChapterReader from '../ui/ChapterReader';

type EditorNode = {
  type: string;
  children: Array<{ text: string }>;
};

type ChapterReadViewProps = {
  title: string;
  content: EditorNode[];
  chapterNumber: number;
  totalChapters: number;
  onPrevious: () => void;
  onNext: () => void;
};

export default function ChapterReadView({
  title,
  content,
  onPrevious,
  onNext
}: ChapterReadViewProps) {
  return (
    <ChapterReader
      title={title}
      content={content}
      onPrevious={onPrevious}
      onNext={onNext}
    />
  );
}
