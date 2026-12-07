// supabase/functions/handle-purchase/index.ts

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";

const COSTS = { UPDATE_USERNAME: 1000 };

// --- ١. ✨ إضافة الدوال المساعدة الجديدة فوق ---
// const WAIT_HOURS = 24; // مدة الانتظار (24 ساعة)
const WAIT_HOURS = 24; // 🛑 0 = وضع الاختبار | 24 = الوضع الحقيقي

function formatRemainingTime(hours) {
  const h = Math.floor(hours);
  const m = Math.floor((hours - h) * 60);
  return `${h} س و ${m} د`;
}

async function handlePurchase(supabaseAdmin, user, senderProfile, options) {
  const { tableName, ownedTableName, itemId, idColumn } = options;

  // 1. التأكد من وجود المنتج
  const { data: item, error: itemError } = await supabaseAdmin
    .from(tableName)
    .select("cost")
    .eq("id", itemId)
    .single();

  if (itemError || !item) {
    throw new Error("العنصر غير موجود");
  }

  const cost = item.cost;

  // 2. التأكد من أن المستخدم عنده نقاط كافية
  if (senderProfile.points < cost) {
    throw new Error("ليس لديك نقاط كافية");
  }

  // 3. التأكد إن المستخدم مش شاري العنصر بالفعل
  const { data: ownership } = await supabaseAdmin
    .from(ownedTableName)
    .select()
    .eq("user_id", user.id)
    .eq(idColumn, itemId)
    .maybeSingle();

  if (ownership) {
    throw new Error("لقد اشتريت هذا العنصر بالفعل");
  }

  // 4. خصم النقاط من المستخدم
  const { error: updateError } = await supabaseAdmin
    .from("profiles")
    .update({ points: senderProfile.points - cost })
    .eq("id", user.id);

  if (updateError) throw updateError;

  // 5. تسجيل العنصر في جدول المقتنيات
  const { error: insertError } = await supabaseAdmin
    .from(ownedTableName)
    .insert({ user_id: user.id, [idColumn]: itemId });

  if (insertError) throw insertError;
}

// ✨✨✨ أضف الدالة المساعدة الجديدة هنا ✨✨✨
const getActiveMultiplier = async (supabaseAdmin, eventKey) => {
  const { data: event, error } = await supabaseAdmin
    .from("app_promotions") // ◀️ الاسم الجديد
    .select("multiplier")
    .eq("event_key", eventKey) // ◀️ العمود الجديد
    .eq("is_active", true)
    .single();

  if (error || !event) {
    return 1; // لو مفيش حدث، المضاعف الافتراضي هو 1
  }
  return event.multiplier;
};
// --- نهاية الإضافة ---

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );
    const {
      data: { user },
    } = await supabaseAdmin.auth.getUser(
      req.headers.get("Authorization")!.replace("Bearer ", "")
    );
    if (!user) {
      // كل الردود الآن ترجع status 200 ولكن مع رسالة خطأ واضحة
      return new Response(JSON.stringify({ error: "المستخدم غير مصرح له" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    const { action, payload } = await req.json();
    const { data: senderProfile, error: profileError } = await supabaseAdmin
      .from("profiles")
      .select("points, is_premium, level, xp")
      .eq("id", user.id)
      .single();

    if (profileError || !senderProfile) {
      // استخدم return new Response بدلاً من throw new Error
      return new Response(
        JSON.stringify({ error: "لم يتم العثور على بروفايل المرسل." }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        }
      );
    }

    switch (action) {
      case "CHECK_USERNAME": {
        const { newUsername } = payload;
        const { data: existingUser } = await supabaseAdmin
          .from("profiles")
          .select("id")
          .eq("username", newUsername)
          .neq("id", user.id)
          .single();

        if (existingUser) {
          return new Response(
            JSON.stringify({ error: "اسم المستخدم هذا مأخوذ بالفعل" }),
            {
              headers: { ...corsHeaders, "Content-Type": "application/json" },
              status: 200,
            }
          );
        }
        return new Response(
          JSON.stringify({ message: "Username is available" }),
          {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
            status: 200,
          }
        );
      }

      // ✨✨✨ هذا هو الجزء الذي تم تصحيحه بالكامل ✨✨✨
      case "UPDATE_USERNAME": {
        if (senderProfile.points < COSTS.UPDATE_USERNAME) {
          return new Response(
            JSON.stringify({ error: "ليس لديك نقاط كافية" }),
            {
              headers: { ...corsHeaders, "Content-Type": "application/json" },
              status: 200,
            }
          );
        }

        const { newUsername } = payload;
        const { error: updateError } = await supabaseAdmin
          .from("profiles")
          .update({
            username: newUsername,
            points: senderProfile.points - COSTS.UPDATE_USERNAME, // استخدام senderProfile هنا
          })
          .eq("id", user.id);
        if (updateError) throw updateError;

        return new Response(
          JSON.stringify({ message: "Username updated successfully!" }),
          {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
            status: 200,
          }
        );
      }

      case "GIFT_BACKGROUND": {
        const { backgroundId, recipientId } = payload;
        if (!backgroundId || !recipientId)
          throw new Error("بيانات الهدية ناقصة");
        if (user.id === recipientId) {
          return new Response(
            JSON.stringify({ error: "لا يمكنك إرسال هدية لنفسك" }),
            {
              status: 200,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
          );
        }

        const { data: recipient, error: recipientError } = await supabaseAdmin
          .from("profiles")
          .select("id, username")
          .eq("id", recipientId)
          .single();
        if (recipientError || !recipient)
          throw new Error("المستخدم المستلم غير موجود");

        const { data: background, error: backgroundError } = await supabaseAdmin
          .from("profile_backgrounds")
          .select("cost, is_giftable, gift_limit")
          .eq("id", backgroundId)
          .single();
        if (backgroundError) throw new Error("لم يتم العثور على الخلفية");
        if (!background.is_giftable)
          throw new Error("هذه الخلفية غير قابلة للإهداء");

        // --- ✨✨✨ هذا هو المنطق الجديد بالكامل ✨✨✨ ---
        // 1. تحقق إذا كان هناك حد أقصى للهدايا لهذه الخلفية
        if (background.gift_limit !== null) {
          // 2. قم بعد عدد المرات التي أرسل فيها "هذا المستخدم" "هذه الخلفية" كهدية
          const { count, error: countError } = await supabaseAdmin
            .from("user_gift_log")
            .select("*", { count: "exact", head: true })
            .eq("sender_id", user.id)
            .eq("background_id", backgroundId);

          if (countError) throw countError;

          // 3. قارن العدد بالحد الأقصى
          if (count !== null && count >= background.gift_limit) {
            return new Response(
              JSON.stringify({
                error: "لقد وصلت للحد الأقصى لإهداء هذه الخلفية",
              }),
              {
                status: 200,
                headers: { ...corsHeaders, "Content-Type": "application/json" },
              }
            );
          }
        }
        // --- نهاية المنطق الجديد ---

        const cost = background.cost;
        if (senderProfile.points < cost) {
          return new Response(
            JSON.stringify({ error: "ليس لديك نقاط كافية" }),
            {
              status: 200,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
          );
        }

        const { data: existingOwnership } = await supabaseAdmin
          .from("user_owned_backgrounds")
          .select()
          .eq("user_id", recipient.id)
          .eq("background_id", backgroundId)
          .single();
        if (existingOwnership) {
          return new Response(
            JSON.stringify({
              error: `المستخدم ${recipient.username} يمتلك هذه الخلفية بالفعل`,
            }),
            {
              status: 200,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
          );
        }

        // --- تنفيذ العملية ---
        await supabaseAdmin
          .from("profiles")
          .update({ points: senderProfile.points - cost })
          .eq("id", user.id);
        // الآن نقوم بإضافة سجل في جدول الهدايا بدلاً من تحديث العداد القديم
        await supabaseAdmin.from("user_gift_log").insert({
          sender_id: user.id,
          recipient_id: recipient.id,
          background_id: backgroundId,
        });
        await supabaseAdmin
          .from("user_owned_backgrounds")
          .insert({ user_id: recipient.id, background_id: backgroundId });

        return new Response(
          JSON.stringify({
            message: `تم إرسال الهدية بنجاح إلى ${recipient.username}!`,
          }),
          {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
            status: 200,
          }
        );
      }

      // ✨ ٣. أصبحت كل حالات الشراء الآن تستدعي الدالة المساعدة
      case "BUY_PROFILE_BACKGROUND":
        await handlePurchase(supabaseAdmin, user, senderProfile, {
          tableName: "profile_backgrounds",
          ownedTableName: "user_owned_backgrounds",
          itemId: payload.backgroundId,
          idColumn: "background_id",
        });
        return new Response(
          JSON.stringify({ message: "تم شراء الخلفية بنجاح!" }),
          {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
            status: 200,
          }
        );

      case "BUY_NAME_COLOR":
        await handlePurchase(supabaseAdmin, user, senderProfile, {
          tableName: "profile_name_colors",
          ownedTableName: "user_owned_colors",
          itemId: payload.colorId,
          idColumn: "color_id",
        });
        return new Response(
          JSON.stringify({ message: "تم شراء اللون بنجاح!" }),
          {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
            status: 200,
          }
        );

      case "BUY_NAME_FONT":
        await handlePurchase(supabaseAdmin, user, senderProfile, {
          tableName: "profile_name_fonts",
          ownedTableName: "user_owned_fonts",
          itemId: payload.fontId,
          idColumn: "font_id",
        });
        return new Response(
          JSON.stringify({ message: "تم شراء الخط بنجاح!" }),
          {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
            status: 200,
          }
        );

      case "BUY_AVATAR_BORDER":
        await handlePurchase(supabaseAdmin, user, senderProfile, {
          tableName: "profile_avatar_borders",
          ownedTableName: "user_owned_borders",
          itemId: payload.borderId,
          idColumn: "border_id",
        });
        return new Response(
          JSON.stringify({ message: "تم شراء الإطار بنجاح!" }),
          {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
            status: 200,
          }
        );

      // --- ٣. ✨ إضافة الـ CASE الجديد بتاع المكافآت ---
      // case "CLAIM_DAILY_REWARD": {
      //   const now = new Date();
      //   const { data: rewardLog } = await supabaseAdmin
      //     .from("daily_rewards_log")
      //     .select("last_claimed_at")
      //     .eq("user_id", user.id)
      //     .single();

      //   if (rewardLog) {
      //     const lastClaimed = new Date(rewardLog.last_claimed_at);
      //     const timeDiffHours =
      //       (now.getTime() - lastClaimed.getTime()) / (1000 * 60 * 60);

      //     if (timeDiffHours < WAIT_HOURS) {
      //       const hoursRemaining = WAIT_HOURS - timeDiffHours;
      //       return new Response(
      //         JSON.stringify({
      //           error: `يجب أن تنتظر ${formatRemainingTime(
      //             hoursRemaining
      //           )} للمحاولة مرة أخرى.`,
      //         }),
      //         {
      //           status: 200,
      //           headers: { ...corsHeaders, "Content-Type": "application/json" },
      //         }
      //       );
      //     }
      //   }

      //   // --- المستخدم مؤهل للمكافأة ---

      //   // ✨ 1. استدعاء الدالة المساعدة الجديدة لجلب المضاعف
      //   const multiplier = await getActiveMultiplier(
      //     supabaseAdmin,
      //     "daily_reward"
      //   );

      //   // (القيم الأساسية مخفضة عشان المضاعفة تبان)
      //   const basePoints = Math.floor(Math.random() * 21) + 10; // (من 10 إلى 30)
      //   const baseXp = Math.floor(Math.random() * 41) + 10; // (من 10 إلى 50)

      //   // ✨ 2. تطبيق المضاعف على القيم
      //   const finalPoints = basePoints * multiplier;
      //   const finalXp = baseXp * multiplier;

      //   const newPoints = senderProfile.points + finalPoints;
      //   const newXp = senderProfile.xp + finalXp;

      //   // --- تنفيذ التحديثات ---
      //   await supabaseAdmin
      //     .from("profiles")
      //     .update({ points: newPoints, xp: newXp }) // ✨ تحديث بالقيم النهائية
      //     .eq("id", user.id);

      //   await supabaseAdmin
      //     .from("daily_rewards_log")
      //     .upsert({ user_id: user.id, last_claimed_at: now.toISOString() });

      //   // --- إرسال رد النجاح ---
      //   return new Response(
      //     JSON.stringify({
      //       message: "تهانينا! لقد حصلت على مكافأتك!",
      //       reward: {
      //         points: finalPoints, // ✨ إرسال القيمة النهائية للتطبيق
      //         xp: finalXp,
      //       },
      //     }),
      //     {
      //       status: 200,
      //       headers: { ...corsHeaders, "Content-Type": "application/json" },
      //     }
      //   );
      // }

      // ... (داخل الـ switch (action))

      // --- ٣. ✨ إضافة الـ CASE الجديد بتاع المكافآت ---
      // case "CLAIM_DAILY_REWARD": {
      //   const now = new Date();
      //   const { data: rewardLog } = await supabaseAdmin
      //     .from("daily_rewards_log")
      //     .select("last_claimed_at")
      //     .eq("user_id", user.id)
      //     .single();

      //   // ✨✨✨ --- (بداية الجزء المُلغى مؤقتًا) --- ✨✨✨
      //   /* // 🛑 تم تعطيل هذا الجزء مؤقتًا لغرض الاختبار
      //   if (rewardLog) {
      //     const lastClaimed = new Date(rewardLog.last_claimed_at);
      //     const timeDiffHours = (now.getTime() - lastClaimed.getTime()) / (1000 * 60 * 60);

      //     if (timeDiffHours < WAIT_HOURS) {
      //       const hoursRemaining = WAIT_HOURS - timeDiffHours;
      //       return new Response(JSON.stringify({
      //         error: `يجب أن تنتظر ${formatRemainingTime(hoursRemaining)} للمحاولة مرة أخرى.`
      //       }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      //     }
      //   }
      //   */
      //   // ✨✨✨ --- (نهاية الجزء المُلغى مؤقتًا) --- ✨✨✨

      //   // --- المستخدم مؤهل للمكافأة ---
      //   const multiplier = await getActiveMultiplier(
      //     supabaseAdmin,
      //     "daily_reward"
      //   );
      //   const basePoints = Math.floor(Math.random() * 21) + 10;
      //   const baseXp = Math.floor(Math.random() * 41) + 10;
      //   const finalPoints = basePoints * multiplier;
      //   const finalXp = baseXp * multiplier;

      //   const newPoints = senderProfile.points + finalPoints;
      //   const newXp = senderProfile.xp + finalXp;

      //   // --- تنفيذ التحديثات ---
      //   await supabaseAdmin
      //     .from("profiles")
      //     .update({ points: newPoints, xp: newXp })
      //     .eq("id", user.id);
      //   await supabaseAdmin
      //     .from("daily_rewards_log")
      //     .upsert({ user_id: user.id, last_claimed_at: now.toISOString() });

      //   // --- إرسال رد النجاح ---
      //   return new Response(
      //     JSON.stringify({
      //       message: "تهانينا! لقد حصلت على مكافأتك!",
      //       reward: {
      //         points: finalPoints,
      //         xp: finalXp,
      //       },
      //     }),
      //     {
      //       status: 200,
      //       headers: { ...corsHeaders, "Content-Type": "application/json" },
      //     }
      //   );
      // }

      case "CLAIM_DAILY_REWARD": {
        const now = new Date();
        const { data: rewardLog } = await supabaseAdmin
          .from("daily_rewards_log")
          .select("last_claimed_at")
          .eq("user_id", user.id)
          .single();

        if (rewardLog && WAIT_HOURS > 0) {
          // 🛑 تم إضافة شرط وضع الاختبار
          const lastClaimed = new Date(rewardLog.last_claimed_at);
          const timeDiffHours =
            (now.getTime() - lastClaimed.getTime()) / (1000 * 60 * 60);

          if (timeDiffHours < WAIT_HOURS) {
            const hoursRemaining = WAIT_HOURS - timeDiffHours;
            return new Response(
              JSON.stringify({
                error: `يجب أن تنتظر ${formatRemainingTime(
                  hoursRemaining
                )} للمحاولة مرة أخرى.`,
              }),
              {
                status: 200,
                headers: { ...corsHeaders, "Content-Type": "application/json" },
              }
            );
          }
        }

        // --- المستخدم مؤهل للمكافأة ---
        const multiplier = await getActiveMultiplier(
          supabaseAdmin,
          "daily_reward"
        );

        // --- ١. منطق الجوايز الجديد ---
        const roll = Math.random(); // رقم عشوائي من 0 إلى 1
        let rewardType = "";
        let finalPoints = 0;
        let finalXp = 0;

        if (roll < 0.15) {
          // 15% فرصة للجاك بوت
          rewardType = "jackpot";
          finalPoints = (Math.floor(Math.random() * 201) + 300) * multiplier; // (300-500) * 2X
          finalXp = (Math.floor(Math.random() * 201) + 300) * multiplier; // (300-500) * 2X
        } else if (roll < 0.575) {
          // 42.5% فرصة للنقط
          rewardType = "points";
          finalPoints = (Math.floor(Math.random() * 101) + 100) * multiplier; // (100-200) * 2X
        } else {
          // 42.5% فرصة للاكسبي
          rewardType = "xp";
          finalXp = (Math.floor(Math.random() * 101) + 100) * multiplier; // (100-200) * 2X
        }

        const newPoints = senderProfile.points + finalPoints;
        const newXp = senderProfile.xp + finalXp;

        // --- ٢. تنفيذ التحديثات ---
        await supabaseAdmin
          .from("profiles")
          .update({ points: newPoints, xp: newXp })
          .eq("id", user.id);

        await supabaseAdmin
          .from("daily_rewards_log")
          .upsert({ user_id: user.id, last_claimed_at: now.toISOString() });

        // --- ٣. إرسال رد النجاح ---
        return new Response(
          JSON.stringify({
            message: "تهانينا! لقد حصلت على مكافأتك!",
            reward: {
              type: rewardType, // (points, xp, jackpot)
              points: finalPoints,
              xp: finalXp,
            },
          }),
          {
            status: 200,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }

      // ... (باقي الـ switch cases)

      default:
        return new Response(JSON.stringify({ error: "Unknown action" }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
    }
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
