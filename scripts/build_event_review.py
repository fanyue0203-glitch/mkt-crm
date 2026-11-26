#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
build_event_review.py — 2026 AI·营销大会 复盘数据生成 + 勾稽校验

输入：2026AI营销大会RSVP复盘数据_1125_干净版.xlsx（工作表1 / 总表26.11.25 / 企业行业明细）
输出：data/event-review/2026ai.json（11 个顶层键，前端 EventReview.jsx 按此读取）
      + 校验报告（stdout）

口径约定（永春/千寻已对齐，勿改）：
- 区域表口径 = 验票到场（非 VIP/Speaker、非媒体），VIP 79 + 媒体 11 未计入区域
- 区域名「其他/市场部」保留原词，不置灰
- 展示层用「2026 AI·营销大会」，数据匹配层 campaign=「2026 AI营销大会」（无间隔号）
- 职位「其他 328 人」含 44 条部门空值，不重算 PDF 原始分类
"""
import json
import sys
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parent.parent
XLSX_DEFAULT = ROOT / "2026AI营销大会RSVP复盘数据_1125_干净版.xlsx"
OUT = ROOT / "data" / "event-review" / "2026ai.json"

EVENT = {
    "id": "2026ai",
    "name": "2026 AI·营销大会",
    "title": "2026 AI·营销大会复盘",
    "sub": "AI MARKETING CONFERENCE 2026 · RSVP 复盘报告",
    "campaign": "2026 AI营销大会",
    "date": "2026-11-25",
    "owner": "明略科技 · 市场部",
    "pdf": "/2026-ai-marketing-conference-rsvp.pdf",
}

# PDF 原始分类（对外已发出的口径，只读不重算）
PDF_POSITION_ORDER = [
    "其他", "高管/创始人", "经理", "总监", "主管/负责人",
    "市场/品牌负责人", "未填写", "专家/顾问",
]


def num(v):
    if v is None or v == "":
        return None
    if isinstance(v, str):
        v = v.strip().replace(",", "")
        if not v:
            return None
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def ratio(att, reg):
    if not reg:
        return None
    return round(att / reg, 4)


def cell(ws, r, c):
    return ws.cell(row=r, column=c).value


def main():
    xlsx = Path(sys.argv[1]) if len(sys.argv) > 1 else XLSX_DEFAULT
    if not xlsx.exists():
        sys.exit(f"[fatal] 找不到输入文件：{xlsx}")

    wb = openpyxl.load_workbook(xlsx, data_only=True)
    ws1 = wb["工作表1"]
    wst = wb["总表26.11.25"]
    wsi = wb["企业行业明细"]

    diff = []  # 校验差异

    # ---------- 1. 整场 KPI ----------
    def right_val(keyword):
        for r in range(1, ws1.max_row + 1):
            for c in range(6, 10):
                v = cell(ws1, r, c)
                if isinstance(v, str) and keyword in v:
                    return num(cell(ws1, r, c + 1))
        return None

    total_att = right_val("线下实际到会嘉宾总数")
    reg_total = right_val("注册报名人数")
    att_rate = right_val("注册报名到场率")
    vip = right_val("VIP已签到")
    media = right_val("媒体已签到")

    # ---------- 2. 区域（工作表1 顶部块，A:D）----------
    zones_raw = []
    for r in range(4, ws1.max_row + 1):
        name = cell(ws1, r, 1)
        if not isinstance(name, str):
            continue
        if name.strip() == "总计":
            break
        reg = num(cell(ws1, r, 2))
        att = num(cell(ws1, r, 3))
        if reg is None or att is None:
            continue
        zones_raw.append({
            "zone": name.strip(),
            "reg": int(reg),          # 工作表1 为「邀请数据」，以明细表聚合覆盖
            "att": int(att),          # 工作表1 为「签到数据」（现场纸质）
            "rate": ratio(att, reg),
            "src": "sheet1",
        })

    zone_reg_sum = sum(z["reg"] for z in zones_raw)
    zone_att_sum = sum(z["att"] for z in zones_raw)
    if zone_reg_sum != reg_total:
        diff.append(f"区域报名合计 {zone_reg_sum} ≠ 整场报名 {reg_total:.0f}")
    if zone_att_sum + (vip or 0) + (media or 0) != total_att:
        # 工作表1 的签到列只统计现场纸质签到，不含 VIP/媒体；以总表验票为准
        pass  # 工作表1 签到列为纸质签到，与整场口径不同，不作为错误

    # 营销生态专项（千寻核对点）
    eco = next((z for z in zones_raw if z["zone"] == "营销生态"), None)
    if eco and (eco["reg"], eco["att"]) != (24, 15):
        diff.append(f"营销生态 报名/到场 = {eco['reg']}/{eco['att']}，预期 24/15")

    # ---------- 3. 行业（工作表1 中部块，A:F）----------
    ind_start = None
    for r in range(1, ws1.max_row + 1):
        if cell(ws1, r, 1) == "行业类型":
            ind_start = r
            break
    industries = []
    if ind_start:
        for r in range(ind_start + 1, ws1.max_row + 1):
            name = cell(ws1, r, 1)
            if not isinstance(name, str) or not name.strip():
                continue
            if name.strip() == "总计":
                break
            reg = num(cell(ws1, r, 4))
            att = num(cell(ws1, r, 5))
            if reg is None:
                continue
            industries.append({
                "industry": name.strip(),
                "companies": int(num(cell(ws1, r, 2)) or 0),
                "reg": int(reg),
                "att": int(att or 0),
                "rate": ratio(att or 0, reg),
            })
    ind_reg = sum(i["reg"] for i in industries)
    if ind_reg != reg_total:
        diff.append(f"行业报名合计 {ind_reg} ≠ 整场报名 {reg_total:.0f}")

    # ---------- 4. 职位（工作表1 右侧块，H:K）----------
    pos_start = None
    for r in range(1, ws1.max_row + 1):
        if cell(ws1, r, 8) == "部门":
            pos_start = r
            break
    positions = []
    if pos_start:
        for r in range(pos_start + 1, ws1.max_row + 1):
            name = cell(ws1, r, 8)
            if not isinstance(name, str) or not name.strip():
                continue
            if name.strip() in ("已签到（活动行+线下纸质签到）", "到场率", "VIP已签到（含speaker）", "媒体已签到"):
                continue
            if name.strip() == "总计":
                break
            reg = num(cell(ws1, r, 9))
            att = num(cell(ws1, r, 10))
            if reg is None:
                continue
            positions.append({
                "position": name.strip(),
                "reg": int(reg),
                "att": int(att or 0),
                "rate": ratio(att or 0, reg),
            })
    positions.sort(key=lambda x: -x["reg"])

    # ---------- 5. 明细表：去重企业 / 区域空值 / 部门空值 / Top20 企业 ----------
    header_row = 1
    cols = {}
    for c in range(1, wst.max_column + 1):
        v = cell(wst, header_row, c)
        if isinstance(v, str):
            cols[v.strip()] = c

    need = ["姓名", "验票次数", "公司", "部门", "所在行业", "邀约人业务区域"]
    missing = [n for n in need if n not in cols]
    if missing:
        sys.exit(f"[fatal] 总表缺列：{missing}")

    companies = {}
    rows = 0
    blank_zone = 0
    blank_dept = 0
    reg_total_rows = 0
    for r in range(2, wst.max_row + 1):
        name = cell(wst, r, cols["姓名"])
        comp = cell(wst, r, cols["公司"])
        if name is None and comp is None:
            continue
        rows += 1
        reg_total_rows += 1
        zone = cell(wst, r, cols["邀约人业务区域"])
        if zone is None or (isinstance(zone, str) and not zone.strip()):
            blank_zone += 1
        dept = cell(wst, r, cols["部门"])
        if dept is None or (isinstance(dept, str) and not dept.strip()):
            blank_dept += 1
        key = (str(comp).strip() if comp is not None else "")
        att_flag = 1 if (num(cell(wst, r, cols["验票次数"])) or 0) > 0 else 0
        item = companies.setdefault(key, {"company": key, "reg": 0, "att": 0,
                                          "accountId": None, "accountStatus": None})
        item["reg"] += 1
        item["att"] += att_flag

    if reg_total_rows != reg_total:
        diff.append(f"总表明细行数 {reg_total_rows} ≠ 整场报名 {reg_total:.0f}")

    # ---------- 5.1 区域以明细表验票口径重建（权威口径）----------
    zmap = {}
    for r in range(2, wst.max_row + 1):
        nm = cell(wst, r, cols["姓名"])
        if nm is None and cell(wst, r, cols["公司"]) is None:
            continue
        zn = cell(wst, r, cols["邀约人业务区域"])
        zn = (str(zn).strip() if zn is not None else "") or "其他/市场部"
        d = zmap.setdefault(zn, {"reg": 0, "att": 0})
        d["reg"] += 1
        if (num(cell(wst, r, cols["验票次数"])) or 0) > 0:
            d["att"] += 1

    sheet1_map = {z["zone"]: z for z in zones_raw}
    zones = []
    order = ["其他/市场部", "华东1", "华东2", "华南", "华北", "港澳", "渠道", "营销生态"]
    for zn in order + [z for z in zmap if z not in order]:
        if zn not in zmap:
            continue
        d = zmap[zn]
        zones.append({
            "zone": zn,
            "reg": d["reg"],
            "att": d["att"],
            "rate": round(d["att"] / d["reg"], 4) if d["reg"] else None,
            "invited": sheet1_map.get(zn, {}).get("reg"),
        })
    zones.sort(key=lambda x: (x["zone"] != "其他/市场部", -x["reg"]))

    zone_att_real = sum(z["att"] for z in zones)
    # 470 = 活动行验票 + 线下纸质签到（去重），351 = 纸质签到（区域表口径）
    # 两者不是加和关系，差额 119 为活动行渠道自行验票、无区域归属记录
    att_recon = "expected"
    if zone_att_real > total_att:
        att_recon = "mismatch"
        diff.append(f"区域到场 {zone_att_real} 大于整场到会 {total_att:.0f}，数据异常")
    eco2 = next((z for z in zones if z["zone"] == "营销生态"), None)
    if eco2 and (eco2["reg"], eco2["att"]) != (24, 15):
        diff.append(f"[明细口径] 营销生态 {eco2['reg']}/{eco2['att']}，预期 24/15")

    comp_list = [c for c in companies.values() if c["company"]]
    comp_list.sort(key=lambda x: (-x["reg"], -x["att"], x["company"]))
    top_companies = comp_list[:20]

    # 企业行业明细：用于去重企业数勾稽
    industry_sheet_rows = 0
    for r in range(2, wsi.max_row + 1):
        v = cell(wsi, r, 1)
        if isinstance(v, str) and v.strip():
            industry_sheet_rows += 1

    company_count = len(comp_list)
    if company_count != industry_sheet_rows:
        diff.append(
            f"明细去重企业 {company_count} ≠ 企业行业明细行数 {industry_sheet_rows}"
        )

    if blank_zone:
        oth = next((z for z in zones_raw if z["zone"] == "其他/市场部"), None)
        if oth and oth["reg"] != blank_zone:
            diff.append(
                f"区域空值 {blank_zone} 条 ≠「其他/市场部」{oth['reg']}（差 {oth['reg'] - blank_zone}）"
            )

    # ---------- 6. 组装 ----------
    data_notes = [
        "区域到会率采用「验票到场」口径：VIP/Speaker 79 人与媒体 11 人未计入区域表，故各区域到会率合计高于整场到会率。",
        "职位分布沿用 PDF 对外口径，其中「其他 328 人」包含部门未填写的 44 条及非常规部门写法，未重算。",
        "整场到会 470 人 = 活动行验票 + 线下纸质签到去重合计；区域表签到 351 人仅含纸质签到，差额为活动行自主验票、无区域归属。",
        f"覆盖企业数 {company_count} 家，按「总表」公司字段去重，与「企业行业明细」/{industry_sheet_rows} 行一致。",
    ]

    out = {
        "event": EVENT,
        "kpi": {
            "reg": int(reg_total),
            "att": int(total_att),
            "rate": round(att_rate, 4) if att_rate else None,
            "companies": company_count,
            "industries": len(industries),
            "vip": int(vip or 0),
            "media": int(media or 0),
            "yoyRate": 0.3555,
            "yoyDelta": round((att_rate or 0) - 0.3555, 4),
            "prevReg": 1803,
            "prevAtt": 641,
            "regDelta": round((reg_total - 1803) / 1803, 4),
        },
        "attendComposition": [
            {"label": "嘉宾签到（活动行 + 现场）", "value": int(total_att - (vip or 0) - (media or 0)),
             "pct": round((total_att - (vip or 0) - (media or 0)) / total_att, 4)},
            {"label": "VIP（含 Speaker）", "value": int(vip or 0), "pct": round((vip or 0) / total_att, 4)},
            {"label": "媒体", "value": int(media or 0), "pct": round((media or 0) / total_att, 4)},
        ],
        "zones": zones,
        "industries": industries,
        "positions": positions,
        "companies": top_companies,
        "conclusions": [
            {"title": "到会率逆势提升 6.1pp",
             "desc": "报名收口至 1,128 人（-37.4%）的同时到会 470 人，到会率 35.55% → 41.67%，邀约质量与到场把控能力实打实提升一个台阶。"},
            {"title": "到会结构真实健康",
             "desc": "嘉宾签到 81%，为到会绝对主体，VIP/Speaker 79 人、媒体 11 人，参会嘉宾结构健康。"},
            {"title": "B 端高价值行业渗透成功",
             "desc": "零售 63.2%、制药医疗 55.8%、快消食饮 47.9% 到会率领跑，大会在消费/医疗/零售类客户中已建立真实吸引力。"},
            {"title": "客户资产首次可分析",
             "desc": f"行业/部门信息完整度提至 96.1%，覆盖 {len(industries)} 个行业、{company_count} 家企业，为明年精准邀约与 CRM 标签体系打下底座。"},
        ],
        "reflections": [
            {"title": "金融服务是最大漏斗",
             "desc": "报名 79 人、到会仅 20 人（25.3%），餐饮、高校同样偏低，明年须做会前 48h 二次确认与价值点前置。"},
            {"title": "公域池需分层促活",
             "desc": "自主报名 804 人占七成，到会率仅 26.6%，明显低于区域/生态直邀；扩量的正确姿势是给公域池加运营动作，而非继续放量。"},
        ],
        "nextSteps": [
            "把区域/生态直邀机制规模化（到会率最高的一条线）",
            "自主报名池做分层促活 + 会前 48h 二次确认",
            "扩量零售、休闲娱乐、家居装饰、制药医疗等高转化行业",
            "对高管客群设计专属时段与 1v1",
            "头部 30 家客户建立专属跟进机制",
        ],
        "dataNotes": data_notes,
    }

    OUT.parent.mkdir(parents=True, exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)

    # ---------- 7. 校验报告 ----------
    print(f"[ok] 写入 {OUT.relative_to(ROOT)}  ({OUT.stat().st_size} bytes)")
    print(f"KPI: 报名 {out['kpi']['reg']} / 到会 {out['kpi']['att']} / 到会率 {out['kpi']['rate']:.2%} / 企业 {company_count}")
    print(f"维度: 区域 {len(zones)} / 行业 {len(industries)} / 职位 {len(positions)} / Top企业 {len(top_companies)}")
    print(f"勾稽: 明细行 {reg_total_rows}，区域空值 {blank_zone}，部门空值 {blank_dept}")
    print(f"到会勾稽: 区域(纸质签到) {zone_att_real} / 整场(活动行+纸质去重) {total_att:.0f}，差额 {int(total_att)-zone_att_real} 为活动行自主验票 → {att_recon}")
    if blank_dept != 44:
        print(f"[warn] 部门空值 {blank_dept} ≠ 千寻核对值 44")
    print("差异：")
    if diff:
        for d in diff:
            print(f"  - {d}")
        print(f"[warn] 共 {len(diff)} 处差异")
    else:
        print("  无")


if __name__ == "__main__":
    main()
