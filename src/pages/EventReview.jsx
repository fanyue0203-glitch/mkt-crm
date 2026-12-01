import React from 'react';

// 营销大会复盘：整页嵌入完整复盘报告（HTML 视为设计稿，全屏铺满内容区）
// 已按永春 2026-12-01 要求，删去卡片外壳与 RSVP/漏斗等重复数据区，仅保留报告本体。
const REPORT_SRC = '/marketing-campaign/summary-report.html?embed=1&fullscreen=1';
const PDF_HREF = '/marketing-campaign/2026AI营销大会复盘报告.pdf';

export default function EventReview() {
  return (
    <div className="evr-full">
      <iframe
        className="evr-frame"
        title="2026 AI·营销大会阶段性复盘报告"
        src={REPORT_SRC}
      />
      <div className="evr-dock">
        <a className="evr-back" href="/marketing-campaign/event-review">← 返回看板</a>
        <a className="evr-dl" href={PDF_HREF} download="2026AI营销大会复盘报告.pdf">
          <span className="evr-dl-ico">⬇</span> 下载 PDF
        </a>
      </div>
    </div>
  );
}
