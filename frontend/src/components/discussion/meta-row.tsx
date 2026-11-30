import { Calendar, MessageCircle, Tag, Users } from "lucide-react";

import type { PostSnapshotInfo } from "../../lib/api";
import { ABSOLUTE_DATE_FORMATTER, cn } from "../../lib/utils";
import { ForumDisplay, ForumDisplayShort } from "../forum-display";
import { MetaItem } from "../meta-item";
import UserInlineLink from "../user-inline-link";

export type DiscussionMeta = {
  time: Date;
  forum: Exclude<PostSnapshotInfo["forum"], undefined> | null;
  author: Exclude<PostSnapshotInfo["author"], undefined> | null;
  allRepliesCount: number;
  allParticipantsCount: number;
};

export function DiscussionMetaRow({
  discussion,
  compact = false,
}: {
  discussion: DiscussionMeta;
  compact?: boolean;
}) {
  const publishedAt = ABSOLUTE_DATE_FORMATTER.format(discussion.time);

  const metaItems = (
    <>
      <MetaItem icon={Calendar} compact={compact}>
        <time dateTime={discussion.time.toISOString()}>{publishedAt}</time>
      </MetaItem>
      <MetaItem icon={Tag} compact={compact}>
        {compact ? (
          <ForumDisplayShort forum={discussion.forum} />
        ) : (
          <ForumDisplay forum={discussion.forum} />
        )}
      </MetaItem>
      <MetaItem icon={Users} compact={compact}>
        {"参与者\u2009"}
        {discussion.allParticipantsCount.toLocaleString("zh-CN")}
      </MetaItem>
      <MetaItem icon={MessageCircle} compact={compact}>
        {"已保存回复\u2009"}
        {discussion.allRepliesCount.toLocaleString("zh-CN")}
      </MetaItem>
    </>
  );

  const baseClass = "flex flex-wrap items-center gap-x-4 gap-y-2 text-muted-foreground text-sm";

  return (
    <div className={cn(baseClass, !compact && "w-full")}>
      {compact ? (
        <>
          {discussion.author ? <UserInlineLink user={discussion.author} /> : null}
          {metaItems}
        </>
      ) : (
        <>
          <div className="shrink-0">
            {discussion.author ? <UserInlineLink user={discussion.author} /> : null}
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-x-4 gap-y-2 text-right">
            {metaItems}
          </div>
        </>
      )}
    </div>
  );
}
