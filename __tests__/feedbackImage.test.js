// اختبارات صورة «تواصل معنا» — src/lib/feedbackImage.ts
//
// اللي بيتغطى هنا: بناء المسار اللي لازم يطابق سياسة الـstorage، التحقق من
// مسار جاي من الداتا قبل طلب لينك موقّع، تنضيف مسارات المسح اللي بترجّعها
// `admin_delete_feedback`، الضغط (أقصى عرض 1280 + إعادة ضغط لو الحجم كبير)،
// وتنسيق الحجم.

const mockManipulate = jest.fn();
const mockStorageFrom = jest.fn();

jest.mock("expo-image-manipulator", () => ({
  manipulateAsync: (...args) => mockManipulate(...args),
  SaveFormat: { JPEG: "jpeg" },
}));

jest.mock("expo-file-system/legacy", () => ({
  readAsStringAsync: jest.fn(async () => "AAAA"),
  getInfoAsync: jest.fn(async () => ({ exists: true, size: 1234 })),
  EncodingType: { Base64: "base64" },
}));

jest.mock("../src/lib/supabaseClient", () => ({
  supabase: { storage: { from: (...args) => mockStorageFrom(...args) } },
}));

const {
  buildFeedbackImagePath,
  isFeedbackImagePath,
  collectFeedbackImagePaths,
  compressFeedbackImage,
  formatBytes,
  FEEDBACK_IMAGE_MAX_WIDTH,
  FEEDBACK_IMAGE_TARGET_BYTES,
} = require("../src/lib/feedbackImage");

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
// نفس شرط سياسة الرفع: feedback/<uuid>/<اسم الملف>
const POLICY_RE = /^feedback\/[0-9a-f-]{36}\/[^/]+$/;

describe("buildFeedbackImagePath", () => {
  test("بيطلع مسار يطابق سياسة الـstorage", () => {
    const path = buildFeedbackImagePath(
      "2f1c9a3e-1b2c-4d5e-8f90-1234567890ab",
      1700000000000,
      "abcd1234",
    );
    expect(path).toBe("feedback/2f1c9a3e-1b2c-4d5e-8f90-1234567890ab/1700000000000-abcd1234.jpg");
    expect(path).toMatch(POLICY_RE);
    expect(path.split("/")[1]).toMatch(UUID_RE);
  });

  test("لو الفولدر مش uuid بيستبدله بواحد صحيح (حالة الزائر)", () => {
    const path = buildFeedbackImagePath("guest", 1, "x1");
    expect(path).toMatch(POLICY_RE);
    expect(path.split("/")[1]).toMatch(UUID_RE);
    expect(path.startsWith("feedback/")).toBe(true);
  });

  test("مسارات متتالية مش بتتكرر", () => {
    const a = buildFeedbackImagePath("2f1c9a3e-1b2c-4d5e-8f90-1234567890ab");
    const b = buildFeedbackImagePath("2f1c9a3e-1b2c-4d5e-8f90-1234567890ab");
    expect(a).not.toBe(b);
  });
});

describe("isFeedbackImagePath", () => {
  test("بيقبل المسار الصحيح", () => {
    expect(isFeedbackImagePath("feedback/2f1c9a3e-1b2c-4d5e-8f90-1234567890ab/1700-ab.jpg")).toBe(
      true,
    );
  });

  test("بيرفض الفاضي وباكت تاني ومستوى زيادة", () => {
    expect(isFeedbackImagePath(null)).toBe(false);
    expect(isFeedbackImagePath("")).toBe(false);
    expect(isFeedbackImagePath("avatars/2f1c9a3e-1b2c-4d5e-8f90-1234567890ab/a.jpg")).toBe(false);
    expect(isFeedbackImagePath("feedback/not-a-uuid/a.jpg")).toBe(false);
    expect(isFeedbackImagePath("feedback/2f1c9a3e-1b2c-4d5e-8f90-1234567890ab/x/a.jpg")).toBe(
      false,
    );
  });
});

describe("collectFeedbackImagePaths", () => {
  test("بينضّف نتيجة admin_delete_feedback", () => {
    const result = [
      "feedback/2f1c9a3e-1b2c-4d5e-8f90-1234567890ab/a.jpg",
      "",
      null,
      42,
      "avatars/2f1c9a3e-1b2c-4d5e-8f90-1234567890ab/b.jpg",
    ];
    expect(collectFeedbackImagePaths(result)).toEqual([
      "feedback/2f1c9a3e-1b2c-4d5e-8f90-1234567890ab/a.jpg",
    ]);
  });

  test("بيرجّع مصفوفة فاضية لو الدالة رجّعت null أو مش مصفوفة", () => {
    expect(collectFeedbackImagePaths(null)).toEqual([]);
    expect(collectFeedbackImagePaths("feedback/x/y.jpg")).toEqual([]);
    expect(collectFeedbackImagePaths([])).toEqual([]);
  });
});

describe("compressFeedbackImage", () => {
  const mockBlobSize = (bytes) => {
    global.fetch = jest.fn(async () => ({
      blob: async () => ({ size: bytes, type: "image/jpeg" }),
    }));
  };

  beforeEach(() => {
    mockManipulate.mockReset();
    mockStorageFrom.mockReset();
  });

  test("بيصغّر لأقصى عرض 1280 وبضغط 0.7 أول مرة", async () => {
    mockManipulate.mockResolvedValueOnce({ uri: "file:///a.jpg", width: 1280, height: 900 });
    mockBlobSize(180 * 1024);

    const result = await compressFeedbackImage("file:///orig.jpg", 4000, 3000);

    expect(mockManipulate).toHaveBeenCalledTimes(1);
    const [uri, actions, options] = mockManipulate.mock.calls[0];
    expect(uri).toBe("file:///orig.jpg");
    expect(actions).toEqual([{ resize: { width: FEEDBACK_IMAGE_MAX_WIDTH } }]);
    expect(options.compress).toBeCloseTo(0.7);
    expect(options.format).toBe("jpeg");
    expect(result.bytes).toBe(180 * 1024);
    expect(result.width).toBe(1280);
  });

  test("لو الصورة أصغر من 1280 مش بيحط resize", async () => {
    mockManipulate.mockResolvedValueOnce({ uri: "file:///b.jpg", width: 800, height: 600 });
    mockBlobSize(120 * 1024);

    await compressFeedbackImage("file:///small.jpg", 800, 600);

    expect(mockManipulate.mock.calls[0][1]).toEqual([]);
  });

  test("لو الحجم فوق الهدف بيعيد الضغط بجودة أقل (مرتين كحد أقصى)", async () => {
    mockManipulate
      .mockResolvedValueOnce({ uri: "file:///a.jpg", width: 1280, height: 900 })
      .mockResolvedValueOnce({ uri: "file:///b.jpg", width: 1280, height: 900 })
      .mockResolvedValueOnce({ uri: "file:///c.jpg", width: 1280, height: 900 });

    let call = 0;
    global.fetch = jest.fn(async () => {
      call += 1;
      const size = call === 1 ? 900 * 1024 : call === 2 ? 260 * 1024 : 150 * 1024;
      return { blob: async () => ({ size, type: "image/jpeg" }) };
    });

    const result = await compressFeedbackImage("file:///big.jpg", 3000, 2000);

    expect(mockManipulate).toHaveBeenCalledTimes(3);
    expect(mockManipulate.mock.calls[1][2].compress).toBeCloseTo(0.55);
    expect(mockManipulate.mock.calls[2][2].compress).toBeCloseTo(0.4);
    expect(result.bytes).toBeLessThanOrEqual(FEEDBACK_IMAGE_TARGET_BYTES);
  });

  test("لو لسه كبير بعد الجودة الأقل بينزل العرض لـ1024 (خطوة واحدة زيادة)", async () => {
    mockManipulate.mockResolvedValue({ uri: "file:///a.jpg", width: 1024, height: 700 });
    mockBlobSize(4000 * 1024);

    await compressFeedbackImage("file:///huge.jpg", 5000, 4000);

    // 1 + مرتين جودة + خطوة تصغير العرض
    expect(mockManipulate).toHaveBeenCalledTimes(4);
    expect(mockManipulate.mock.calls[3][1]).toEqual([{ resize: { width: 1024 } }]);
  });

  test("لو الضغط وصّل للهدف مش بينزل العرض", async () => {
    mockManipulate.mockResolvedValueOnce({ uri: "file:///a.jpg", width: 1280, height: 900 });
    mockBlobSize(150 * 1024);

    await compressFeedbackImage("file:///ok.jpg", 3000, 2000);

    expect(mockManipulate).toHaveBeenCalledTimes(1);
  });
});

describe("formatBytes", () => {
  test("بيقرّب للكيلوبايت وبيرجّع شرطة للصفر", () => {
    expect(formatBytes(0)).toBe("—");
    expect(formatBytes(512)).toBe("512 بايت");
    expect(formatBytes(184 * 1024)).toBe("184 ك.ب");
    expect(formatBytes(2.5 * 1024 * 1024)).toBe("2.5 م.ب");
  });
});
