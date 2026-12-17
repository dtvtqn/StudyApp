import express from "express";
import path from "path";
import fs from "fs";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(express.json({ limit: "4mb" }));

const IS_VERCEL = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);
const SEED_DB_FILE = path.join(process.cwd(), "db.json");
const DB_FILE = IS_VERCEL ? path.join("/tmp", "db.json") : SEED_DB_FILE;

// Helper for lazy loading Gemini API
let aiInstance: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("Vui lòng cấu hình GEMINI_API_KEY trong biến môi trường (Environment Variables / Secrets) để sử dụng các tính năng AI.");
  }
  if (!aiInstance) {
    aiInstance = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiInstance;
}

// Interfaces
interface PdfPageContent {
  pageNumber: number;
  title: string;
  content: string;
  summary?: string;
  keyConcepts?: string[];
}

interface Lesson {
  id: string;
  title: string;
  subject: string;
  grade: string;
  description: string;
  pdfContent: string;
  pdfPages: PdfPageContent[];
  youtubeUrl: string;
  createdBy: string;
  createdAt: string;
}

interface Question {
  id: string;
  lessonId: string;
  videoTime: number;
  pdfPage: number;
  questionText: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
  difficulty: "Dễ" | "Trung bình" | "Khó";
}

interface StudentProgress {
  id: string;
  studentId: string;
  lessonId: string;
  maxWatchedTime: number;
  completedPercent: number;
  totalStudyTime: number;
  tabSwitchCount: number;
  badges: string[];
  lastAccessedAt: string;
  isCompleted?: boolean;
}

interface AnswerRecord {
  id: string;
  studentId: string;
  lessonId: string;
  questionId: string;
  selectedAnswer: number;
  isCorrect: boolean;
  answeredAt: string;
}

interface ParentMessage {
  id: string;
  studentId: string;
  message: string;
  createdAt: string;
}

interface DbSchema {
  lessons: Lesson[];
  questions: Question[];
  progress: StudentProgress[];
  answers: AnswerRecord[];
  messages: ParentMessage[];
}

// Standard Mock Data
const INITIAL_LESSONS: Lesson[] = [
  {
    id: "lesson-1",
    title: "Vòng Tuần Hoàn Của Nước",
    subject: "Khoa học",
    grade: "Lớp 4",
    description: "Tìm hiểu về quá trình bốc hơi, ngưng tụ, tạo mưa và vòng tuần hoàn vô tận của nước trên Trái Đất.",
    pdfContent: "Vòng Tuần Hoàn Của Nước: Nước bao phủ hơn 70% bề mặt Trái Đất. Toàn bộ nước này không đứng yên mà liên tục di chuyển giữa mặt đất, bầu khí quyển và đại dương thông qua một chu trình vô tận gọi là vòng tuần hoàn nước. Chu trình này gồm 4 giai đoạn chính:\n\n1. Sự bốc hơi: Mặt Trời tỏa nhiệt sưởi ấm nước ở các đại dương, sông hồ. Nhiệt độ làm nước chuyển từ thể lỏng sang thể khí (hơi nước) và bay lên không trung. Thực vật cũng đóng góp hơi nước qua quá trình thoát hơi nước của lá cây.\n\n2. Sự ngưng tụ: Khi hơi nước bay lên cao, nhiệt độ giảm dần làm hơi nước lạnh đi và ngưng tụ lại thành hàng triệu hạt nước nhỏ li ti. Những hạt nước này tụ lại với nhau tạo thành những đám mây trôi lửng lơ trên bầu trời. Khi mây tích tụ ngày càng nhiều nước, chúng trở nên nặng nề và xám xịt.\n\n3. Sự tạo mưa: Khi các hạt nước trong mây quá lớn và nặng, trọng lực sẽ kéo chúng rơi xuống mặt đất dưới dạng mưa, tuyết hoặc mưa đá.\n\n4. Sự ngấm và dòng chảy trở lại: Nước mưa rơi xuống đất sẽ ngấm vào mạch nước ngầm hoặc chảy theo các khe suối, sông ngòi để đổ lại về ao, hồ, biển và đại dương. Từ đây, một vòng tuần hoàn nước mới lại bắt đầu dưới sức nóng của Mặt Trời.",
    pdfPages: [
      {
        pageNumber: 1,
        title: "1. Sự bốc hơi của nước",
        content: "<p>Nước ở sông, hồ, biển liên tục bốc hơi khi có nhiệt độ ấm từ mặt trời. Nước biến thành hơi nước vô hình bay lên cao. Hơi nước ấm nhẹ hơn không khí xung quanh nên bay cao lên bầu trời. Ngoài ra, cây cối cũng thoát hơi nước qua lá.</p><div class='bg-blue-50 border-l-4 border-blue-500 p-3 my-2'><strong class='text-blue-700'>Khái niệm quan trọng:</strong> <em>Sự bốc hơi (Evaporation)</em> là quá trình nước chuyển từ thể lỏng sang thể khí (hơi nước) do tác dụng của nhiệt độ.</div>",
        summary: "Mặt Trời làm ấm nước, khiến nước biến thành hơi nước và bay lên cao bầu trời.",
        keyConcepts: ["Sự bốc hơi", "Mặt Trời", "Hơi nước"]
      },
      {
        pageNumber: 2,
        title: "2. Sự ngưng tụ và tạo mây",
        content: "<p>Khi hơi nước bay lên cao, gặp lạnh sẽ ngưng tụ thành các hạt nước nhỏ xíu. Nhiều hạt nước tụ lại với nhau tạo thành những đám mây trôi bồng bềnh trên bầu trời. Khi mây chứa quá nhiều hạt nước và không khí không thể đỡ nổi nữa, chúng chuyển sang màu xám xịt chuẩn bị mưa.</p><div class='bg-blue-50 border-l-4 border-blue-500 p-3 my-2'><strong class='text-blue-700'>Khái niệm quan trọng:</strong> <em>Sự ngưng tụ (Condensation)</em> là quá trình hơi nước chuyển từ thể khí ngược lại thể lỏng khi gặp nhiệt độ lạnh.</div>",
        summary: "Hơi nước bay lên cao gặp lạnh ngưng tụ thành hạt nước nhỏ, tụ lại tạo thành mây xám nặng trĩu.",
        keyConcepts: ["Sự ngưng tụ", "Hạt nước", "Tạo mây"]
      },
      {
        pageNumber: 3,
        title: "3. Mưa và dòng chảy trở lại",
        content: "<p>Khi đám mây quá nặng, các hạt nước rơi xuống đất tạo thành những cơn mưa mát rượi. Nước mưa rơi xuống mặt đất, một phần ngấm xuống lòng đất tạo thành nước ngầm, phần còn lại chảy vào ao, hồ, sông, suối và cuối cùng lại đổ ra đại dương bao la.</p><div class='bg-blue-50 border-l-4 border-blue-500 p-3 my-2'><strong class='text-blue-700'>Khái niệm quan trọng:</strong> <em>Mưa (Precipitation)</em> và <em>Dòng chảy (Runoff)</em> giúp phân phối lại lượng nước ngọt cho sự sống trên đất liền trước khi quay về biển cả.</div>",
        summary: "Mây nặng trĩu rơi xuống đất làm mưa, nước mưa chảy theo các dòng sông suối trở lại đại dương.",
        keyConcepts: ["Mưa", "Nước ngầm", "Dòng chảy"]
      },
      {
        pageNumber: 4,
        title: "4. Vòng tuần hoàn khép kín",
        content: "<p>Toàn bộ quá trình bốc hơi, ngưng tụ thành mây, tạo thành mưa rơi xuống rồi lại bốc hơi gọi là <strong>Vòng Tuần Hoàn Của Nước</strong>. Quá trình này diễn ra liên tục, lặp đi lặp lại không bao giờ ngừng nghỉ, giúp cung cấp nước ngọt cho muôn loài sinh vật sống sót.</p><div class='bg-green-50 border-l-4 border-green-500 p-3 my-2'><strong class='text-green-700'>Ý nghĩa sự sống:</strong> Nếu vòng tuần hoàn nước ngừng lại, nguồn nước ngọt trên đất liền sẽ cạn kiệt, Trái Đất sẽ trở thành sa mạc và sự sống sẽ biến mất.</div>",
        summary: "Vòng tuần hoàn nước diễn ra liên tục và vĩnh cửu, là chìa khóa duy trì sự sống trên Trái Đất.",
        keyConcepts: ["Vòng tuần hoàn khép kín", "Sự sống vĩnh cửu", "Nguồn nước ngọt"]
      }
    ],
    youtubeUrl: "https://www.youtube.com/watch?v=S8gT1LclI_M",
    createdBy: "teacher-1",
    createdAt: new Date().toISOString()
  },
  {
    id: "lesson-2",
    title: "Khám Phá Hệ Mặt Trời",
    subject: "Khoa học",
    grade: "Lớp 5",
    description: "Hành trình thám hiểm vũ trụ, khám phá Mặt Trời và 8 hành tinh quay xung quanh trong Thái Dương Hệ.",
    pdfContent: "Hệ Mặt Trời (Thái Dương Hệ): Là một hệ hành tinh có Mặt Trời ở trung tâm và các thiên thể quay xung quanh. Có 8 hành tinh lớn quay quanh Mặt Trời, chia thành hai nhóm chính:\n\n1. Các hành tinh đá (vòng trong): Sao Thủy, Sao Kim, Trái Đất và Sao Hỏa. Chúng cấu tạo chủ yếu từ đá và kim loại, có bề mặt rắn chắc.\n- Sao Thủy là hành tinh nhỏ nhất và nằm gần Mặt Trời nhất.\n- Sao Kim là hành tinh nóng nhất do bầu khí quyển dày đặc giữ nhiệt độ cực cao.\n- Trái Đất là hành tinh duy nhất có sự sống và có nước lỏng trên bề mặt.\n- Sao Hỏa được gọi là hành tinh đỏ do bề mặt nhiều bụi sắt oxit.\n\n2. Các hành tinh khí khổng lồ (vòng ngoài): Sao Mộc, Sao Thổ, Sao Thiên Vương và Sao Hải Vương. Chúng rất lớn và cấu tạo chủ yếu từ khí Hydro và Heli.\n- Sao Mộc là hành tinh lớn nhất với vết đỏ lớn nổi tiếng.\n- Sao Thổ nổi bật với vành đai băng đá rực rỡ.\n- Sao Thiên Vương có trục quay bị nghiêng hoàn toàn một bên.\n- Sao Hải Vương là hành tinh lạnh giá và nhiều gió bão nhất.",
    pdfPages: [
      {
        pageNumber: 1,
        title: "1. Mặt Trời - Ngôi sao trung tâm",
        content: "<p>Mặt Trời là một ngôi sao khổng lồ tự phát sáng, nằm ở trung tâm của Hệ Mặt Trời. Nhiệt độ bề mặt Mặt Trời cực kỳ nóng (khoảng 5.500 độ C). Tất cả các hành tinh đều quay quanh Mặt Trời do lực hấp dẫn khổng lồ của nó. Ánh sáng Mặt Trời mất khoảng 8 phút để đến Trái Đất.</p><div class='bg-yellow-50 border-l-4 border-yellow-500 p-3 my-2'><strong class='text-yellow-700'>Khái niệm quan trọng:</strong> <em>Mặt Trời</em> là một ngôi sao, tự phát ra năng lượng thông qua phản ứng nhiệt hạch, cung cấp nguồn ánh sáng và nhiệt cần thiết cho Trái Đất.</div>",
        summary: "Mặt Trời là ngôi sao tự phát sáng cực nóng ở trung tâm Hệ Mặt Trời, giữ các hành tinh quay quanh bằng trọng lực.",
        keyConcepts: ["Mặt Trời", "Ngôi sao tự phát sáng", "Lực hấp dẫn"]
      },
      {
        pageNumber: 2,
        title: "2. Các hành tinh đá gần Mặt Trời",
        content: "<p>Có 4 hành tinh vòng trong có bề mặt đá rắn chắc: <strong>Sao Thủy</strong> (nhỏ nhất và gần Mặt Trời nhất), <strong>Sao Kim</strong> (nóng nhất Hệ Mặt Trời do bầu khí quyển CO2 dày đặc giữ nhiệt hiệu ứng nhà kính), <strong>Trái Đất</strong> (hành tinh xanh có sự sống dồi dào), và <strong>Sao Hỏa</strong> (hành tinh đỏ có bề mặt khô cằn chứa nhiều sắt oxit).</p><div class='bg-yellow-50 border-l-4 border-yellow-500 p-3 my-2'><strong class='text-yellow-700'>Hành tinh đá (Terrestrial Planets):</strong> Có đặc điểm chung là bề mặt rắn, kích thước nhỏ gọn và quay tương đối chậm quanh trục.</div>",
        summary: "Nhóm hành tinh đá gồm Sao Thủy, Sao Kim (nóng nhất), Trái Đất (sự sống) và Sao Hỏa (hành tinh đỏ).",
        keyConcepts: ["Sao Thủy", "Sao Kim nóng nhất", "Trái Đất", "Sao Hỏa"]
      },
      {
        pageNumber: 3,
        title: "3. Các hành tinh khí khổng lồ ở xa",
        content: "<p>4 hành tinh vòng ngoài cực kỳ khổng lồ cấu tạo chủ yếu từ chất khí: <strong>Sao Mộc</strong> (lớn nhất Hệ Mặt Trời, có cơn bão Vết Đỏ Lớn khổng lồ), <strong>Sao Thổ</strong> (đẹp đẽ với vành đai băng đá lớn lấp lánh quanh xích đạo), <strong>Sao Thiên Vương</strong> (quay nghiêng một góc gần 98 độ), và <strong>Sao Hải Vương</strong> (hành tinh xanh lam lạnh giá đầy bão tố gió mạnh nhất).</p><div class='bg-blue-50 border-l-4 border-blue-500 p-3 my-2'><strong class='text-blue-700'>Hành tinh khí (Gas Giants):</strong> Có kích thước rất lớn, cấu tạo chủ yếu từ Hydro, Heli và không có bề mặt rắn thực sự để đặt chân lên.</div>",
        summary: "Nhóm hành tinh khí rất lớn gồm Sao Mộc, Sao Thổ (có vành đai đẹp), Sao Thiên Vương và Sao Hải Vương lạnh giá.",
        keyConcepts: ["Sao Mộc khổng lồ", "Sao Thổ vành đai", "Sao Hải Vương lạnh giá"]
      },
      {
        pageNumber: 4,
        title: "4. Trái Đất - Ngôi nhà xanh duy nhất",
        content: "<p>Trái Đất là hành tinh duy nhất trong Hệ Mặt Trời được biết đến là có sự sống dồi dào. Nhờ vị trí khoảng cách vừa phải từ Mặt Trời (vùng Goldilocks), có bầu khí quyển giàu Oxy và nước ở dạng lỏng chiếm 70% bề mặt, Trái Đất duy trì nhiệt độ lý tưởng cho con người, động vật phát triển sinh sôi.</p><div class='bg-green-50 border-l-4 border-green-500 p-3 my-2'><strong class='text-green-700'>Điều kiện sự sống:</strong> Bầu khí quyển Trái Đất không chỉ cung cấp oxy mà còn hoạt động như một tấm khiên chắn các tia cực tím độc hại từ vũ trụ.</div>",
        summary: "Trái Đất là hành tinh xanh nằm ở khoảng cách lý tưởng, duy trì oxy và nước lỏng để tạo nên sự sống độc nhất.",
        keyConcepts: ["Trái Đất xanh", "Vùng sự sống", "Khí quyển bảo vệ"]
      }
    ],
    youtubeUrl: "https://www.youtube.com/watch?v=kY31R95C7hQ",
    createdBy: "teacher-1",
    createdAt: new Date().toISOString()
  }
];

const INITIAL_QUESTIONS: Question[] = [
  {
    id: "q1",
    lessonId: "lesson-1",
    videoTime: 20,
    pdfPage: 1,
    questionText: "Nguồn năng lượng chính nào thúc đẩy sự bốc hơi nước trong vòng tuần hoàn nước?",
    options: [
      "Sức gió thổi từ biển khơi",
      "Nhiệt độ tỏa ra từ Mặt Trời",
      "Trọng lực hút của Trái Đất",
      "Dòng chảy xiết của các con sông"
    ],
    correctAnswer: 1,
    explanation: "Mặt Trời tỏa nhiệt năng khổng lồ làm sưởi ấm nước ở bề mặt sông, hồ, biển, cung cấp năng lượng cần thiết để nước chuyển từ thể lỏng thành thể khí (bốc hơi).",
    difficulty: "Dễ"
  },
  {
    id: "q2",
    lessonId: "lesson-1",
    videoTime: 50,
    pdfPage: 2,
    questionText: "Khi hơi nước bốc lên cao gặp lạnh, quá trình vật lý nào sẽ diễn ra tiếp theo?",
    options: [
      "Nước chuyển trực tiếp thành băng tuyết",
      "Hơi nước biến mất hoàn toàn vào vũ trụ",
      "Hơi nước ngưng tụ thành hạt nước nhỏ tạo mây",
      "Nước bốc hơi nhanh gấp đôi bình thường"
    ],
    correctAnswer: 2,
    explanation: "Khi bay lên cao, hơi nước gặp nhiệt độ lạnh hơn sẽ chuyển ngược từ thể khí sang thể lỏng, ngưng tụ lại thành các hạt nước nhỏ li ti bám tụ tạo mây.",
    difficulty: "Trung bình"
  },
  {
    id: "q3",
    lessonId: "lesson-1",
    videoTime: 90,
    pdfPage: 2,
    questionText: "Tại sao những đám mây dông tích tụ trước cơn mưa thường có màu xám xịt?",
    options: [
      "Do mây hấp thụ khói bụi và ô nhiễm môi trường",
      "Vì mây tích trữ lượng hạt nước khổng lồ và rất dày, ngăn cản ánh sáng Mặt Trời chiếu qua",
      "Do gió mạnh thổi màu sắc từ mặt đất lên mây",
      "Mây bị cháy do sấm sét tạo ra"
    ],
    correctAnswer: 1,
    explanation: "Mây dông chứa mật độ hạt nước cực kỳ dày đặc và lớn, khiến ánh sáng mặt trời không thể xuyên qua dễ dàng được, làm mây nhìn từ mặt đất có màu xám đậm u ám.",
    difficulty: "Khó"
  },
  {
    id: "q4",
    lessonId: "lesson-1",
    videoTime: 140,
    pdfPage: 3,
    questionText: "Nước mưa rơi xuống đất sẽ chảy qua sông suối đổ về ao hồ biển lớn. Hiện tượng này gọi là gì?",
    options: [
      "Sự bốc hơi vĩnh viễn",
      "Sự thăng hoa tinh thể",
      "Hiện tượng ngấm và tạo dòng chảy (Runoff)",
      "Sự đông đặc bề mặt"
    ],
    correctAnswer: 2,
    explanation: "Nước mưa rơi xuống đất chảy theo các độ dốc địa hình tập trung thành các rãnh, suối, sông chảy ra biển, gọi chung là sự ngấm và tạo dòng chảy trở lại.",
    difficulty: "Trung bình"
  },
  {
    id: "q5",
    lessonId: "lesson-1",
    videoTime: 180,
    pdfPage: 4,
    questionText: "Nếu vòng tuần hoàn của nước trên Trái Đất đột ngột ngừng hoạt động hoàn toàn, hậu quả là gì?",
    options: [
      "Các con sông sẽ có nhiều nước ngọt và sạch hơn",
      "Thời tiết sẽ luôn mát mẻ và dễ chịu",
      "Nguồn nước ngọt trên đất liền cạn kiệt, đe dọa sự sống của muôn loài sinh vật",
      "Gió bão trên Trái Đất sẽ chấm dứt mãi mãi"
    ],
    correctAnswer: 2,
    explanation: "Vòng tuần hoàn nước giúp tái sinh nguồn nước ngọt vĩnh cửu. Nếu ngừng lại, lượng nước ngọt trên lục địa sẽ biến mất, đất đai khô cằn và sinh vật sống sẽ chết khát.",
    difficulty: "Khó"
  },
  {
    id: "q6",
    lessonId: "lesson-2",
    videoTime: 30,
    pdfPage: 2,
    questionText: "Hành tinh nào có kích thước nhỏ nhất và nằm ở vị trí gần Mặt Trời nhất?",
    options: [
      "Sao Kim (Venus)",
      "Sao Thủy (Mercury)",
      "Trái Đất (Earth)",
      "Sao Hỏa (Mars)"
    ],
    correctAnswer: 1,
    explanation: "Sao Thủy là hành tinh đá nhỏ nhất, có chu kỳ quay quanh Mặt Trời nhanh nhất do nó nằm ở khoảng cách gần Mặt Trời nhất.",
    difficulty: "Dễ"
  },
  {
    id: "q7",
    lessonId: "lesson-2",
    videoTime: 75,
    pdfPage: 2,
    questionText: "Tại sao Sao Kim lại là hành tinh nóng nhất trong Hệ Mặt Trời mặc dù nó đứng sau Sao Thủy?",
    options: [
      "Vì Sao Kim tự sinh ra ngọn lửa trên bề mặt",
      "Do có nhiều phi thuyền vũ trụ hạ cánh phát ra nhiệt lượng lớn",
      "Do bầu khí quyển của nó chứa đầy khí cacbonic cực dày tạo ra hiệu ứng nhà kính cực độ giữ chặt nhiệt lượng",
      "Mặt Trời ưu tiên truyền sóng nhiệt tới Sao Kim mạnh hơn"
    ],
    correctAnswer: 2,
    explanation: "Sao Kim có khí quyển CO2 siêu dày nén nhiệt lượng khổng lồ không cho thoát ra ngoài, làm nhiệt độ bề mặt đạt hơn 460 độ C, nóng hơn cả Sao Thủy cận kề Mặt Trời.",
    difficulty: "Khó"
  },
  {
    id: "q8",
    lessonId: "lesson-2",
    videoTime: 120,
    pdfPage: 3,
    questionText: "Hành tinh nào khổng lồ nhất trong Hệ Mặt Trời, lớn tới mức chứa được hơn 1.300 Trái Đất bên trong?",
    options: [
      "Sao Thổ",
      "Sao Hải Vương",
      "Sao Mộc",
      "Sao Thiên Vương"
    ],
    correctAnswer: 2,
    explanation: "Sao Mộc (Jupiter) là hành tinh lớn nhất Hệ Mặt Trời. Nó là một người khổng lồ khí với khối lượng gấp 318 lần Trái Đất của chúng ta.",
    difficulty: "Dễ"
  },
  {
    id: "q9",
    lessonId: "lesson-2",
    videoTime: 170,
    pdfPage: 3,
    questionText: "Vành đai sáng lấp lánh vô cùng đẹp đẽ bao quanh Sao Thổ được cấu tạo từ các thành phần chính nào?",
    options: [
      "Các khí nóng phát quang tự nhiên",
      "Hàng tỷ hạt băng tuyết, mảnh đá nhỏ và bụi vũ trụ quay liên tục",
      "Vàng, kim cương và đá quý vỡ vụn trôi dạt",
      "Lớp mây chứa đầy axit sulfuric phản quang"
    ],
    correctAnswer: 1,
    explanation: "Vành đai Sao Thổ không phải chất rắn liền mạch mà gồm hàng tỷ hạt băng nước tinh khiết, hạt bụi đá có kích thước từ hạt cát đến căn nhà nhỏ quay đồng tâm quanh xích đạo.",
    difficulty: "Trung bình"
  },
  {
    id: "q10",
    lessonId: "lesson-2",
    videoTime: 215,
    pdfPage: 4,
    questionText: "Tại sao Trái Đất lại là hành tinh duy nhất chứa đựng sự sống kỳ diệu?",
    options: [
      "Nhờ nằm ở vùng khoảng cách vàng phù hợp, có bầu khí quyển giữ Oxy và có nước dạng lỏng dồi dào",
      "Vì Trái Đất là hành tinh cổ xưa nhất vũ trụ",
      "Do Trái Đất có nhiều rừng vàng biển bạc chứa khoáng sản quý hiếm nhất",
      "Bởi vì Trái Đất có lực hút mạnh nhất Hệ Mặt Trời giữ chân con người"
    ],
    correctAnswer: 0,
    explanation: "Trái Đất có khoảng cách vàng vừa đủ để nước tồn tại thể lỏng, có khí quyển thích hợp cung cấp Oxy để thở và bảo vệ sinh vật trước bức xạ vũ trụ độc hại.",
    difficulty: "Trung bình"
  }
];

const INITIAL_PROGRESS: StudentProgress[] = [
  {
    id: "prog-1",
    studentId: "student-1",
    lessonId: "lesson-1",
    maxWatchedTime: 45,
    completedPercent: 35,
    totalStudyTime: 120,
    tabSwitchCount: 1,
    badges: ["FOCUS_STAR"],
    lastAccessedAt: new Date().toISOString()
  },
  {
    id: "prog-2",
    studentId: "student-1",
    lessonId: "lesson-2",
    maxWatchedTime: 0,
    completedPercent: 0,
    totalStudyTime: 0,
    tabSwitchCount: 0,
    badges: [],
    lastAccessedAt: new Date().toISOString()
  },
  {
    id: "prog-3",
    studentId: "student-2",
    lessonId: "lesson-1",
    maxWatchedTime: 180,
    completedPercent: 100,
    totalStudyTime: 360,
    tabSwitchCount: 0,
    badges: ["FOCUS_STAR", "PERFECT_QUIZ", "COMPLETED_LESSON"],
    lastAccessedAt: new Date().toISOString()
  }
];

const INITIAL_ANSWERS: AnswerRecord[] = [
  {
    id: "ans-1",
    studentId: "student-1",
    lessonId: "lesson-1",
    questionId: "q1",
    selectedAnswer: 1,
    isCorrect: true,
    answeredAt: new Date().toISOString()
  },
  {
    id: "ans-2",
    studentId: "student-1",
    lessonId: "lesson-1",
    questionId: "q2",
    selectedAnswer: 0,
    isCorrect: false,
    answeredAt: new Date().toISOString()
  },
  {
    id: "ans-3",
    studentId: "student-2",
    lessonId: "lesson-1",
    questionId: "q1",
    selectedAnswer: 1,
    isCorrect: true,
    answeredAt: new Date().toISOString()
  },
  {
    id: "ans-4",
    studentId: "student-2",
    lessonId: "lesson-1",
    questionId: "q2",
    selectedAnswer: 2,
    isCorrect: true,
    answeredAt: new Date().toISOString()
  },
  {
    id: "ans-5",
    studentId: "student-2",
    lessonId: "lesson-1",
    questionId: "q3",
    selectedAnswer: 1,
    isCorrect: true,
    answeredAt: new Date().toISOString()
  },
  {
    id: "ans-6",
    studentId: "student-2",
    lessonId: "lesson-1",
    questionId: "q4",
    selectedAnswer: 2,
    isCorrect: true,
    answeredAt: new Date().toISOString()
  },
  {
    id: "ans-7",
    studentId: "student-2",
    lessonId: "lesson-1",
    questionId: "q5",
    selectedAnswer: 2,
    isCorrect: true,
    answeredAt: new Date().toISOString()
  }
];

const INITIAL_MESSAGES: ParentMessage[] = [
  {
    id: "msg-1",
    studentId: "student-1",
    message: "Gia Bảo ơi, hãy cố gắng học chăm chỉ nhé! Bố mẹ luôn ủng hộ con đấy. 🥰",
    createdAt: new Date().toISOString()
  }
];

// Load Database State
let db: DbSchema = {
  lessons: INITIAL_LESSONS,
  questions: INITIAL_QUESTIONS,
  progress: INITIAL_PROGRESS,
  answers: INITIAL_ANSWERS,
  messages: INITIAL_MESSAGES
};

function readDb() {
  try {
    if (fs.existsSync(DB_FILE)) {
      const data = fs.readFileSync(DB_FILE, "utf-8");
      db = JSON.parse(data);
    } else if (IS_VERCEL && fs.existsSync(SEED_DB_FILE)) {
      const data = fs.readFileSync(SEED_DB_FILE, "utf-8");
      db = JSON.parse(data);
      writeDb();
    } else {
      writeDb();
    }
  } catch (err) {
    console.error("Lỗi đọc file db.json, dùng in-memory state:", err);
  }
}

function writeDb() {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), "utf-8");
  } catch (err) {
    console.error("Lỗi ghi file db.json:", err);
  }
}

// Initialize database
readDb();

// Students profiles
const STUDENTS = [
  { id: "student-1", name: "Gia Bảo", email: "giabao@school.edu.vn", age: 10, grade: "Lớp 4", parentName: "Chị Lan" },
  { id: "student-2", name: "Minh Thư", email: "minhthu@school.edu.vn", age: 11, grade: "Lớp 5", parentName: "Anh Hùng" }
];

// --- API ENDPOINTS ---

// Healthcheck endpoint (useful for verifying Vercel deployment & env vars)
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    runtime: IS_VERCEL ? "vercel-serverless" : "node-server",
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY)
  });
});

// Get Lessons List
app.get("/api/lessons", (req, res) => {
  res.json(db.lessons);
});

// Create Lesson
app.post("/api/lessons", (req, res) => {
  const { title, subject, grade, description, pdfContent, pdfPages, youtubeUrl, createdBy, questions } = req.body;

  if (!title || !subject || !grade || !youtubeUrl) {
    return res.status(400).json({ error: "Thiếu thông tin bắt buộc" });
  }

  const newLessonId = `lesson-${Date.now()}`;

  let structuredPages: PdfPageContent[] = pdfPages || [];
  if (structuredPages.length === 0 && pdfContent) {
    const sections = pdfContent.split(/\n\s*\n/);
    let currentPageNum = 1;
    let tempContent = "";

    for (let i = 0; i < sections.length; i++) {
      tempContent += `<p>${sections[i].replace(/\n/g, "<br/>")}</p>`;
      if ((i + 1) % 2 === 0 || i === sections.length - 1) {
        structuredPages.push({
          pageNumber: currentPageNum,
          title: `Trang ${currentPageNum}: ${sections[i].substring(0, 30)}...`,
          content: tempContent,
          summary: `Nội dung tóm tắt cho trang ${currentPageNum} của tài liệu.`,
          keyConcepts: [sections[i].substring(0, 15)]
        });
        currentPageNum++;
        tempContent = "";
      }
    }
  }

  const newLesson: Lesson = {
    id: newLessonId,
    title,
    subject,
    grade,
    description,
    pdfContent: pdfContent || "",
    pdfPages: structuredPages.length > 0 ? structuredPages : [
      {
        pageNumber: 1,
        title: "Trang 1: Giới thiệu bài học",
        content: `<p>${description || "Tài liệu học tập của bài học."}</p>`,
        summary: description || "Tóm tắt bài học",
        keyConcepts: [title]
      }
    ],
    youtubeUrl,
    createdBy: createdBy || "teacher-1",
    createdAt: new Date().toISOString()
  };

  db.lessons.push(newLesson);

  if (questions && Array.isArray(questions)) {
    questions.forEach((q, idx) => {
      const newQ: Question = {
        id: `q-${Date.now()}-${idx}`,
        lessonId: newLessonId,
        videoTime: parseInt(q.videoTime) || 10,
        pdfPage: parseInt(q.pdfPage) || 1,
        questionText: q.questionText,
        options: q.options || ["A", "B", "C", "D"],
        correctAnswer: parseInt(q.correctAnswer) || 0,
        explanation: q.explanation || "Không có giải thích.",
        difficulty: q.difficulty || "Trung bình"
      };
      db.questions.push(newQ);
    });
  }

  writeDb();
  res.status(201).json({ lesson: newLesson });
});

// Get single lesson details with questions
app.get("/api/lessons/:id", (req, res) => {
  const lesson = db.lessons.find((l) => l.id === req.params.id);
  if (!lesson) {
    return res.status(404).json({ error: "Không tìm thấy bài học" });
  }
  const questions = db.questions.filter((q) => q.lessonId === req.params.id);
  res.json({ ...lesson, questions });
});

// Delete Lesson
app.delete("/api/lessons/:id", (req, res) => {
  const lessonIndex = db.lessons.findIndex((l) => l.id === req.params.id);
  if (lessonIndex === -1) {
    return res.status(404).json({ error: "Không tìm thấy bài học" });
  }

  db.lessons.splice(lessonIndex, 1);
  db.questions = db.questions.filter((q) => q.lessonId !== req.params.id);
  db.progress = db.progress.filter((p) => p.lessonId !== req.params.id);
  db.answers = db.answers.filter((a) => a.lessonId !== req.params.id);

  writeDb();
  res.json({ message: "Đã xóa bài học thành công" });
});

// Get Student Progress for specific lesson
app.get("/api/student-progress/:studentId/:lessonId", (req, res) => {
  const { studentId, lessonId } = req.params;
  let progress = db.progress.find((p) => p.studentId === studentId && p.lessonId === lessonId);

  if (!progress) {
    progress = {
      id: `prog-${Date.now()}`,
      studentId,
      lessonId,
      maxWatchedTime: 0,
      completedPercent: 0,
      totalStudyTime: 0,
      tabSwitchCount: 0,
      badges: [],
      lastAccessedAt: new Date().toISOString()
    };
    db.progress.push(progress);
    writeDb();
  }

  res.json(progress);
});

// Update Student Progress
app.post("/api/student-progress", (req, res) => {
  const { studentId, lessonId, maxWatchedTime, completedPercent, totalStudyTime, tabSwitchCount, badges, isCompleted } = req.body;

  if (!studentId || !lessonId) {
    return res.status(400).json({ error: "Thiếu studentId hoặc lessonId" });
  }

  const progressIndex = db.progress.findIndex((p) => p.studentId === studentId && p.lessonId === lessonId);

  if (progressIndex === -1) {
    const newProgress: StudentProgress = {
      id: `prog-${Date.now()}`,
      studentId,
      lessonId,
      maxWatchedTime: maxWatchedTime || 0,
      completedPercent: completedPercent || 0,
      totalStudyTime: totalStudyTime || 0,
      tabSwitchCount: tabSwitchCount || 0,
      badges: badges || [],
      lastAccessedAt: new Date().toISOString(),
      isCompleted: isCompleted || false
    };
    db.progress.push(newProgress);
    writeDb();
    res.json(newProgress);
  } else {
    const updated = {
      ...db.progress[progressIndex],
      maxWatchedTime: maxWatchedTime !== undefined ? maxWatchedTime : db.progress[progressIndex].maxWatchedTime,
      completedPercent: completedPercent !== undefined ? completedPercent : db.progress[progressIndex].completedPercent,
      totalStudyTime: totalStudyTime !== undefined ? db.progress[progressIndex].totalStudyTime + totalStudyTime : db.progress[progressIndex].totalStudyTime,
      tabSwitchCount: tabSwitchCount !== undefined ? tabSwitchCount : db.progress[progressIndex].tabSwitchCount,
      badges: badges !== undefined ? Array.from(new Set([...db.progress[progressIndex].badges, ...badges])) : db.progress[progressIndex].badges,
      isCompleted: isCompleted !== undefined ? isCompleted : db.progress[progressIndex].isCompleted,
      lastAccessedAt: new Date().toISOString()
    };
    db.progress[progressIndex] = updated;
    writeDb();
    res.json(updated);
  }
});

// Get student answer logs
app.get("/api/answer-records/:studentId/:lessonId", (req, res) => {
  const { studentId, lessonId } = req.params;
  const records = db.answers.filter((a) => a.studentId === studentId && a.lessonId === lessonId);
  res.json(records);
});

// Record Student Answer
app.post("/api/answer-records", (req, res) => {
  const { studentId, lessonId, questionId, selectedAnswer } = req.body;

  if (!studentId || !lessonId || !questionId || selectedAnswer === undefined) {
    return res.status(400).json({ error: "Thiếu dữ liệu nộp câu trả lời" });
  }

  const question = db.questions.find((q) => q.id === questionId);
  if (!question) {
    return res.status(404).json({ error: "Không tìm thấy câu hỏi" });
  }

  const isCorrect = question.correctAnswer === selectedAnswer;

  const existingIndex = db.answers.findIndex((a) => a.studentId === studentId && a.questionId === questionId);
  const newRecord: AnswerRecord = {
    id: existingIndex !== -1 ? db.answers[existingIndex].id : `ans-${Date.now()}`,
    studentId,
    lessonId,
    questionId,
    selectedAnswer,
    isCorrect,
    answeredAt: new Date().toISOString()
  };

  if (existingIndex !== -1) {
    db.answers[existingIndex] = newRecord;
  } else {
    db.answers.push(newRecord);
  }

  if (isCorrect) {
    const studentAnswers = db.answers.filter(a => a.studentId === studentId && a.lessonId === lessonId);
    let streak = 0;
    const sortedAnswers = [...studentAnswers].sort((a, b) => new Date(a.answeredAt).getTime() - new Date(b.answeredAt).getTime());
    for (let i = sortedAnswers.length - 1; i >= 0; i--) {
      if (sortedAnswers[i].isCorrect) {
        streak++;
      } else {
        break;
      }
    }

    if (streak >= 5) {
      const progIndex = db.progress.findIndex(p => p.studentId === studentId && p.lessonId === lessonId);
      if (progIndex !== -1 && !db.progress[progIndex].badges.includes("QUIZ_MASTER")) {
        db.progress[progIndex].badges.push("QUIZ_MASTER");
      }
    }
  }

  writeDb();
  res.json({ record: newRecord, question });
});

// Get Students Progress and Stats
app.get("/api/students", (req, res) => {
  const studentsWithStats = STUDENTS.map(student => {
    const studentProgress = db.progress.filter(p => p.studentId === student.id);
    const studentAnswers = db.answers.filter(a => a.studentId === student.id);

    const correctCount = studentAnswers.filter(a => a.isCorrect).length;
    const totalAnswered = studentAnswers.length;
    const accuracy = totalAnswered > 0 ? Math.round((correctCount / totalAnswered) * 100) : 0;
    const totalTimeSpent = studentProgress.reduce((sum, p) => sum + p.totalStudyTime, 0);
    const totalTabSwitches = studentProgress.reduce((sum, p) => sum + p.tabSwitchCount, 0);
    const lessonCompletionCount = studentProgress.filter(p => p.isCompleted).length;

    const wrongAnswers = studentAnswers.filter(a => !a.isCorrect);
    const weakConcepts = wrongAnswers.map(wa => {
      const q = db.questions.find(quest => quest.id === wa.questionId);
      const l = db.lessons.find(less => less.id === wa.lessonId);
      return q ? {
        lessonTitle: l?.title || "Bài học",
        questionText: q.questionText,
        difficulty: q.difficulty,
        pdfPage: q.pdfPage,
        videoTime: q.videoTime,
        explanation: q.explanation
      } : null;
    }).filter(Boolean);

    return {
      ...student,
      progressList: studentProgress,
      accuracy,
      correctCount,
      totalAnswered,
      totalTimeSpent,
      totalTabSwitches,
      lessonCompletionCount,
      weakConcepts
    };
  });

  res.json(studentsWithStats);
});

// Parent Dashboard API
app.get("/api/parent/summary/:studentId", (req, res) => {
  const student = STUDENTS.find(s => s.id === req.params.studentId);
  if (!student) {
    return res.status(404).json({ error: "Không tìm thấy học sinh" });
  }

  const progressList = db.progress.filter(p => p.studentId === student.id);
  const answersList = db.answers.filter(a => a.studentId === student.id);
  const messagesList = db.messages.filter(m => m.studentId === student.id);

  const totalStudyTime = progressList.reduce((sum, p) => sum + p.totalStudyTime, 0);
  const correctCount = answersList.filter(a => a.isCorrect).length;
  const wrongCount = answersList.filter(a => !a.isCorrect).length;
  const accuracy = answersList.length > 0 ? Math.round((correctCount / answersList.length) * 100) : 0;
  const tabSwitches = progressList.reduce((sum, p) => sum + p.tabSwitchCount, 0);

  const reviewNeeded = answersList.filter(a => !a.isCorrect).map(record => {
    const question = db.questions.find(q => q.id === record.questionId);
    const lesson = db.lessons.find(l => l.id === record.lessonId);
    return {
      lessonId: record.lessonId,
      lessonTitle: lesson?.title || "Bài học",
      questionId: record.questionId,
      questionText: question?.questionText || "",
      correctOption: question ? question.options[question.correctAnswer] : "",
      explanation: question?.explanation || "",
      pdfPage: question?.pdfPage || 1,
      videoTime: question?.videoTime || 0,
    };
  });

  res.json({
    student,
    stats: {
      totalStudyTime,
      correctCount,
      wrongCount,
      accuracy,
      tabSwitches,
      completedLessons: progressList.filter(p => p.isCompleted).length
    },
    reviewNeeded,
    messages: messagesList
  });
});

// Parent sends encouragement message
app.post("/api/parent/message", (req, res) => {
  const { studentId, message } = req.body;
  if (!studentId || !message) {
    return res.status(400).json({ error: "Thiếu studentId hoặc lời nhắn" });
  }

  const newMessage: ParentMessage = {
    id: `msg-${Date.now()}`,
    studentId,
    message,
    createdAt: new Date().toISOString()
  };

  db.messages.push(newMessage);
  writeDb();
  res.status(201).json(newMessage);
});

// Get encouragement messages for student
app.get("/api/parent/message/:studentId", (req, res) => {
  const messages = db.messages.filter(m => m.studentId === req.params.studentId);
  res.json(messages);
});

// --- GEMINI AI INTEGRATION ROUTE PROXIES ---

// AI Summarizes a Textbook Page
app.post("/api/gemini/summarize", async (req, res) => {
  const { title, content } = req.body;
  if (!content) {
    return res.status(400).json({ error: "Thiếu nội dung văn bản" });
  }

  try {
    const ai = getGeminiClient();
    const systemInstruction = "Bạn là Trợ lý Giáo viên Tiểu học vui vẻ, ngôn ngữ trong sáng dễ hiểu cho học sinh lớp 4-5 Việt Nam. Hãy tóm tắt nội dung học tập sau đây thành 1-2 câu ngắn gọn, sống động và hấp dẫn trẻ em.";

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `Hãy tóm tắt tiêu đề này: "${title || "Nội dung học tập"}" và nội dung: "${content}".`,
      config: {
        systemInstruction,
        temperature: 0.7
      }
    });

    const summary = response.text || "Tóm tắt không khả dụng.";
    res.json({ summary });
  } catch (err: any) {
    console.error("Gemini Summarize Error:", err);
    res.status(500).json({ error: err.message || "Lỗi máy chủ khi gọi Gemini API" });
  }
});

// AI Q&A Chat with Textbook Document
app.post("/api/gemini/qa", async (req, res) => {
  const { question, pdfContent, chatHistory } = req.body;
  if (!question || !pdfContent) {
    return res.status(400).json({ error: "Thiếu câu hỏi hoặc nội dung sách để làm ngữ cảnh." });
  }

  try {
    const ai = getGeminiClient();
    const systemInstruction = `Bạn là Trợ lý Học tập AI thông minh, cực kỳ thân thiện cho trẻ em Việt Nam. 
Hãy trả lời các câu hỏi của học sinh dựa TRÊN THÔNG TIN từ sách giáo khoa được cung cấp bên dưới. 
- Chỉ dùng thông tin trong sách giáo khoa được cung cấp, không bịa đặt thêm.
- Diễn đạt ngắn gọn, súc tích (dưới 150 từ), dùng các từ ngữ dễ thương, khuyến khích các bé.
- Nếu thông tin câu hỏi không có trong sách, hãy trả lời một cách lịch sự rằng nội dung này không có trong bài học hiện tại, và gợi ý bé hỏi những câu liên quan đến bài học.

NGỮ CẢNH SÁCH GIÁO KHOA:
${pdfContent}`;

    const contents: any[] = [];
    if (chatHistory && Array.isArray(chatHistory)) {
      chatHistory.forEach(h => {
        contents.push({ role: h.role === "user" ? "user" : "model", parts: [{ text: h.text }] });
      });
    }
    contents.push({ role: "user", parts: [{ text: question }] });

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents,
      config: {
        systemInstruction,
        temperature: 0.5
      }
    });

    const answer = response.text || "Hì hì, tớ chưa nghĩ ra câu trả lời rồi.";
    res.json({ answer });
  } catch (err: any) {
    console.error("Gemini QA Error:", err);
    res.status(500).json({ error: err.message || "Lỗi máy chủ khi gọi Gemini API" });
  }
});

// AI Auto-Generates Quiz Questions from Document Text
app.post("/api/gemini/generate-questions", async (req, res) => {
  const { title, pdfContent } = req.body;
  if (!pdfContent) {
    return res.status(400).json({ error: "Thiếu nội dung văn bản để tạo câu hỏi." });
  }

  try {
    const ai = getGeminiClient();
    const systemInstruction = `Bạn là Chuyên gia Khảo thí Giáo dục Giáo dục Tiểu học. 
Nhiệm vụ của bạn là đọc kỹ tài liệu bài học và tự động tạo ra 3-5 câu hỏi trắc nghiệm chất lượng cao.
Mỗi câu hỏi phải đi kèm:
- Nội dung câu hỏi trắc nghiệm rõ ràng, phù hợp lứa tuổi học sinh (9-11 tuổi).
- 4 đáp án (A, B, C, D).
- Đáp án đúng (với chỉ số index từ 0 tương ứng với A=0, B=1, C=2, D=3).
- Giải thích chi tiết tại sao đáp án đó đúng và liên hệ với bài học.
- Mức độ khó: Chọn một trong ['Dễ', 'Trung bình', 'Khó'].
- Gợi ý mốc thời gian video xuất hiện (phỏng đoán khoảng giây từ 10 đến 200, phân bố rải rác).
- Gợi ý trang PDF liên quan (phỏng đoán số trang từ 1 đến 4).

Bạn BẮT BUỘC phải trả về kết quả theo định dạng JSON chuẩn theo schema sau:
Một mảng các đối tượng câu hỏi.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `Hãy tạo 3 câu hỏi trắc nghiệm tiếng Việt từ nội dung bài học "${title || "Chủ đề"}" sau:\n${pdfContent}`,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        temperature: 0.8,
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              questionText: { type: Type.STRING, description: "Nội dung câu hỏi trắc nghiệm." },
              options: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Mảng chứa đúng 4 đáp án lựa chọn."
              },
              correctAnswer: {
                type: Type.INTEGER,
                description: "Chỉ số index của đáp án đúng (0 cho đáp án 1, 1 cho đáp án 2, 2 cho đáp án 3, 3 cho đáp án 4)."
              },
              explanation: { type: Type.STRING, description: "Giải thích ngắn gọn lý do chọn đáp án này và kiến thức liên quan." },
              difficulty: { type: Type.STRING, description: "Mức độ: Dễ, Trung bình, hoặc Khó." },
              videoTime: { type: Type.INTEGER, description: "Mốc giây video thích hợp xuất hiện (từ 10 đến 180)." },
              pdfPage: { type: Type.INTEGER, description: "Trang tài liệu tương ứng chứa kiến thức này (từ 1 đến 4)." }
            },
            required: ["questionText", "options", "correctAnswer", "explanation", "difficulty", "videoTime", "pdfPage"]
          }
        }
      }
    });

    const questionsJson = response.text ? JSON.parse(response.text.trim()) : [];
    res.json({ questions: questionsJson });
  } catch (err: any) {
    console.error("Gemini Generate Questions Error:", err);
    res.status(500).json({ error: err.message || "Lỗi máy chủ khi tạo câu hỏi tự động." });
  }
});

// AI Auto-Generates Flashcards from Document Text
app.post("/api/gemini/generate-flashcards", async (req, res) => {
  const { title, pdfContent } = req.body;
  if (!pdfContent) {
    return res.status(400).json({ error: "Thiếu nội dung văn bản để tạo thẻ ghi nhớ." });
  }

  try {
    const ai = getGeminiClient();
    const systemInstruction = `Bạn là Trợ lý Học tập thông minh. Hãy đọc tài liệu và tạo ra 4-5 Thẻ ghi nhớ (Flashcard) giúp học sinh ôn tập nhanh các từ khóa, khái niệm cốt lõi.
Mỗi thẻ gồm:
- Mặt trước (front): Là một câu hỏi ngắn gọn hoặc thuật ngữ (ví dụ: 'Sự ngưng tụ là gì?').
- Mặt sau (back): Câu trả lời ngắn gọn, cô đọng nhất (ví dụ: 'Là hơi nước gặp lạnh chuyển thành các hạt nước lỏng tạo mây.').

Hãy trả về kết quả theo định dạng JSON chuẩn: mảng các đối tượng gồm { id, front, back }.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `Hãy tạo 4 thẻ ghi nhớ tiếng Việt tóm tắt kiến thức của bài học "${title || "Chủ đề"}" sau:\n${pdfContent}`,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        temperature: 0.7,
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING, description: "Mã định danh thẻ tự sinh duy nhất." },
              front: { type: Type.STRING, description: "Câu hỏi hoặc định nghĩa ở mặt trước." },
              back: { type: Type.STRING, description: "Nội dung giải đáp cô đọng ở mặt sau." }
            },
            required: ["id", "front", "back"]
          }
        }
      }
    });

    const flashcardsJson = response.text ? JSON.parse(response.text.trim()) : [];
    res.json({ flashcards: flashcardsJson });
  } catch (err: any) {
    console.error("Gemini Generate Flashcards Error:", err);
    res.status(500).json({ error: err.message || "Lỗi máy chủ khi tạo flashcard tự động." });
  }
});

export default app;
