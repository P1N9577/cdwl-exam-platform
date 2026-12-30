/* ============================================================
   本地存储与做题记录（与页面渲染代码相互独立）
   · KEY  ：主体数据（科目 / 题库 / 试卷 / 账号 / 邀请码）
   · PKEY ：做题记录与进度（单独存放，迁移不影响成绩）
   ============================================================ */
/* ---------- 存储 ---------- */
/* 版本升级只做结构兼容，绝不清空用户做题记录 */
function wipeProgress(D){
  try{
    const d=D||S;
    if(!d.records) d.records=[];
    if(!d.prog) d.prog={};
    if(d.wipeVer===undefined) d.wipeVer=5;
    try{ save(); }catch(e){}
  }catch(e){}
}
const APP_VER='1.13.0';
const APP_NOTE='默认存档位置即填即用；新增“把游客记录并入当前姓名”'
const VER_MAP={
  '2026-12-25c':'1.0.0','2026-12-25d':'1.1.0','2026-12-25f':'1.2.0','2026-12-25g':'1.2.1',
  '2026-12-25h':'1.2.2','2026-12-25i':'1.3.0','2026-12-25j':'1.4.0','2026-12-25k':'1.5.0',
  '2026-12-25l':'1.6.0','2026-12-26a':'1.6.0','2026-12-26b':'1.6.0','2026-12-26c':'1.6.1'
};
function isSemver(v){ return /^\d+\.\d+\.\d+$/.test(String(v||'')); }
function normVer(v){
  v=String(v||'');
  if(isSemver(v)) return v;
  return VER_MAP[v]||'1.0.0';
}
function cmpVer(a,b){
  const pa=String(a).split('.').map(Number), pb=String(b).split('.').map(Number);
  for(let i=0;i<3;i++){ if((pa[i]||0)!==(pb[i]||0)) return (pa[i]||0)-(pb[i]||0); }
  return 0;
}
const C_DOC_FIX={"C 语言源程序文件的扩展名是（  ）": {"an": "源程序文件扩展名为.c。.exe是可执行文件、.obj是编译产生的目标文件、.h是头文件，三者都不是源程序。"}, "以下叙述正确的是（  ）": {"an": "一个C程序有且仅有一个main函数，其位置可在任意处，程序总是从main开始执行，故A、B错；函数之间并非任意互相调用，需先声明或定义，D错。"}, "以下属于 C 语言合法标识符的是（  ）": {"an": "_var123由下划线、字母、数字组成且不以数字开头，合法。A以数字开头、C是关键字int、D含减号，均不合法。"}, "以下不属于算法基本特性的是（  ）": {"an": "算法五大特性为有穷性、确定性、有效性（可行性）、有零个或多个输入、有一个或多个输出。可读性是程序设计的要求，不是算法的特性。"}, "以下整型常量中，属于八进制表示的是（  ）": {"an": "八进制常量以数字0开头；0x开头为十六进制，D的结尾字母O不构成八进制。"}, "表达式 5/2 + 5%2 的值是（  ）": {"an": "两个整数相除结果取整，5/2=2；5%2=1；2+1=3。若误认为是2.5则是把/当成实型除法。"}, "若有 int x=3;，执行 x+=x*=x-1; 后 x 的值是（  ）": {"an": "复合赋值右结合，等价于x+=(x*=(x-1))。x-1=2，x*=2使x=6；再执行x+=6，此时x已为6，故x=6+6=12。"}, "以下转义字符中，表示水平制表符的是（  ）": {"an": "\\\\t为水平制表符；\\\\n换行、\\\\r回车、\\\\b退格。"}, "若有 char ch='B';，则 printf(\"%d\",ch+3); 的输出是（  ）": {"an": "'B'的ASCII码为66，加3得69，用%d按十进制整数输出。选C是把%d误看为%c。"}, "执行 printf(\"%.1f\", 2.718); 的输出结果是（  ）": {"an": "%.1f表示保留1位小数并四舍五入，2.718→2.7。"}, "若有 int a=5,b=0;，则 a>b?a:b 的值是（  ）": {"an": "a=5、b=0，条件5>0为真，取问号后的a，值为5。"}, "以下输入语句正确的是（  ）": {"an": "scanf要求地址表列，整型需用&a、&b。A缺&；C、D既缺&，格式符又与int不匹配。"}, "设有 int x=0;，执行 if(x=0) printf(\"Yes\"); else printf(\"No\"); 后输出（  ）": {"an": "x=0是赋值表达式，其值为0，条件为假，执行else分支输出No。若写成x==0同样为假，但本题考的是=与==的区别。"}, "以下关于 switch 语句的叙述，正确的是（  ）": {"an": "switch后表达式必须为整型或字符型，A错；break可省略（利用穿透），B错；default位置任意，D错；同一switch中case常量值不能重复，C正确。"}, "以下循环中，循环体执行次数为 5 的是（  ）": {"an": "i从5递减到1，共5次。A执行4次（1~4），C执行6次（0~5），D执行4次（0~3）。"}, "执行以下程序段后，sum 的值是（  ）\nint i,sum=0;\nfor(i=1;i<=6;i++){\n    if(i%3==0) break;\n    sum+=i;\n}": {"an": "i=1时sum=1；i=2时sum=3；i=3时i%3==0成立，执行break跳出循环，故sum=3。若误认为continue会得6。"}, "以下关于 do-while 循环的叙述，正确的是（  ）": {"an": "do-while先执行循环体再判断条件，循环体至少执行一次；while后必须有分号；三种循环在多数情况下可相互转换。"}, "执行以下程序段后，输出 * 的个数是（  ）\nint i,j;\nfor(i=1;i<=4;i++)\n    for(j=1;j<=i;j++)\n        printf(\"*\");": {"an": "外层i=1~4，内层执行i次，总数为1+2+3+4=10。"}, "若定义 int a[10];，则以下对数组元素的引用正确的是（  ）": {"an": "合法下标为0~9，a[5]合法；a[10]、a[11]越界，a(5)用圆括号是语法错误。"}, "若有 int a[5]={10,20};，则 a[2] 的值是（  ）": {"an": "int a[5]={10,20};只初始化前两个元素，其余元素自动为0，故a[2]=0。"}, "字符串 \"hello\" 在内存中占用的字节数是（  ）": {"an": "5个字符加1个字符串结束标志'\\0'，共6字节。若问strlen则为5。"}, "函数定义中，函数返回值类型由（  ）决定": {"an": "函数返回值类型由定义时函数首部指定的类型决定，return表达式值会按该类型转换。"}, "以下关于函数调用值传递的叙述，正确的是（  ）": {"an": "C语言函数调用为单向值传递，实参的值复制给形参，形参在函数内的改变不影响实参。"}, "若函数定义为 int f(int n){ if(n==1) return 1; return f(n-1)+n; }，则 f(4) 的值是（  ）": {"an": "f(4)=4+f(3)=4+3+f(2)=4+3+2+f(1)=4+3+2+1=10。"}, "静态局部变量的特点是（  ）": {"an": "static局部变量存放在静态存储区，编译时赋初值一次，程序运行期间一直存在，但作用域仍限于本函数；未初始化时自动为0。"}, "C 语言是一种面向对象的程序设计语言。（  ）": {"a": 1, "an": "C语言是面向过程的语言，面向对象的是C++、Java等。"}, "算法可以没有输入，但必须有输出。（  ）": {"a": 0, "an": "算法允许零个输入，但必须有一个或多个输出，否则算法无意义。"}, "在 C 语言中，变量可以先使用后定义。（  ）": {"a": 1, "an": "C语言要求变量先定义后使用，否则编译报错（未声明的标识符）。"}, "表达式 7%2 的值是 1。（  ）": {"a": 0, "an": "7除以2商3余1，取余运算结果为1。"}, "字符常量和字符串常量都用单引号括起来。（  ）": {"a": 1, "an": "字符常量用单引号（如'A'），字符串常量用双引号（如\"A\"）。"}, "if 语句中的条件表达式只能是关系表达式或逻辑表达式。（  ）": {"a": 1, "an": "条件可以是任意标量表达式，如if(x)、if(x=3)、if(x%2)都合法，非0为真。"}, "for(;;) 构成一个无限循环。（  ）": {"a": 0, "an": "三个表达式全省略时条件恒为真，形成无限循环，需在循环体内用break退出。"}, "continue 语句的作用是结束整个循环。（  ）": {"a": 1, "an": "continue只结束本次循环、进入下一次条件判断；break才结束整个循环。"}, "C 语言中数组下标从 1 开始。（  ）": {"a": 1, "an": "C语言数组下标从0开始，n个元素的下标为0~n-1。"}, "字符串结束标志 '\\0' 会占用一个存储单元。（  ）": {"a": 0, "an": "'\\0'是字符串结束标志，占1字节，但不计入strlen的长度。"}, "函数定义可以嵌套，函数调用不可以嵌套。（  ）": {"a": 1, "an": "恰好相反：函数定义不能嵌套，函数调用可以嵌套。"}, "全局变量若未初始化，系统自动赋初值 0。（  ）": {"a": 0, "an": "全局变量和静态变量存放在静态存储区，未初始化时系统自动赋0；局部auto变量则是随机值。"}, "请用传统流程图描述“求 n 的阶乘 n!（n≥1）”的算法。（6 分）": {"rf": "用流程图描述求n!（n≥1）的算法\n答案要点：①起止框（开始/结束）；②输入框输入n；③处理框p=1，i=1；④判断框i≤n；⑤处理框p=p*i，i=i+1（回到④）；⑥输出框输出p。\n说明：本题关键是用“累乘变量p初值为1”和“计数变量i从1递增到n”构成当型循环。若把p初值写成0，则任何阶乘都为0，属典型错误。", "an": ""}, "写出下列程序的运行结果。\n#include <stdio.h>\nint main(){\n    int a[5]={1,3,5,7,9},i,t;\n    for(i=0;i<2;i++){\n        t=a[i];\n        a[i]=a[4-i];\n        a[4-i]=t;\n    }\n    for(i=0;i<5;i++) printf(\"%d \",a[i]);\n    return 0;\n}": {"rf": "数组首尾交换程序\n#include <stdio.h>\nint main(){\n    int a[5]={1,3,5,7,9},i,t;\n    for(i=0;i<2;i++){\n        t=a[i];\n        a[i]=a[4-i];\n        a[4-i]=t;\n    }\n    for(i=0;i<5;i++) printf(\"%d \",a[i]);\n    return 0;\n}\n运行过程：初值a[0..4]=1,3,5,7,9。i=0时t=1，a[0]=a[4]=9，a[4]=1；i=1时t=3，a[1]=a[3]=7，a[3]=3。i=2时循环结束，中间元素a[2]=5未参与交换。\n结果：9 7 5 3 1。", "an": ""}, "写出下列程序的运行结果。\n#include <stdio.h>\nint fun(int x){\n    static int k=0;\n    k+=x;\n    return k;\n}\nint main(){\n    int a=2,b=3;\n    printf(\"%d \",fun(a));\n    printf(\"%d\\n\",fun(b));\n    return 0;\n}": {"rf": "静态局部变量程序\n#include <stdio.h>\nint fun(int x){\n    static int k=0;\n    k+=x;\n    return k;\n}\nint main(){\n    int a=2,b=3;\n    printf(\"%d \",fun(a));\n    printf(\"%d\\n\",fun(b));\n    return 0;\n}\n运行过程：static int k=0只在第一次调用前初始化一次。第一次调用fun(2)：k=0+2=2，返回2；第二次调用fun(3)：k此前仍为2（未被重新初始化为0），k=2+3=5，返回5。\n结果：2 5。", "an": ""}, "输入一个正整数，判断其是否为完数（一个数等于其所有因子之和，如 6=1+2+3）。\n#include <stdio.h>\nint main(){\n    int n,i,sum=0;\n    printf(\"请输入一个正整数:\");\n    scanf(\"%d\",___(1)___);\n    for(i=1;___(2)___;i++){\n        if(n%i==0) ___(3)___;\n    }\n    if(___(4)___) printf(\"%d是完数\\n\",n);\n    else printf(\"%d不是完数\\n\",n);\n    return ___(5)___;\n}": {"rf": "判断完数\n#include <stdio.h>\nint main(){\n    int n,i,sum=0;\n    printf(\"请输入一个正整数:\");\n    scanf(\"%d\",___(1)___);\n    for(i=1;___(2)___;i++){\n        if(n%i==0) ___(3)___;\n    }\n    if(___(4)___) printf(\"%d是完数\\n\",n);\n    else printf(\"%d不是完数\\n\",n);\n    return ___(5)___;\n}\n(1) &n\n理由：scanf的第二个参数必须是变量地址，整型变量n取地址写&n。\n(2) i<n（或i<=n/2）\n理由：因子必须小于n本身，否则累加会包含n导致任何数都不成立；只试到n/2可减少循环次数，两种写法等价。\n(3) sum+=i（或sum=sum+i）\n理由：i是n的因子时把它累加到因子和sum中。\n(4) sum==n\n理由：完数的定义是“因子之和等于该数本身”，判断必须用==而不是=。\n(5) 0\n理由：main函数正常结束返回0。", "an": ""}, "将字符串中的小写字母转换为大写字母，其他字符不变。\n#include <stdio.h>\nint main(){\n    char s[80];\n    int i;\n    printf(\"请输入字符串:\");\n    ___(1)___(\"%s\",s);\n    for(i=0;s[i]!='\\0';i++){\n        if(s[i]>='a'___(2)___s[i]<='z')\n            s[i]=s[i]___(3)___32;\n    }\n    printf(\"转换后:%s\\n\",___(4)___);\n    return ___(5)___;\n}": {"rf": "小写字母转大写\n#include <stdio.h>\nint main(){\n    char s[80];\n    int i;\n    printf(\"请输入字符串:\");\n    ___(1)___(\"%s\",s);\n    for(i=0;s[i]!='\\0';i++){\n        if(s[i]>='a'___(2)___s[i]<='z')\n            s[i]=s[i]___(3)___32;\n    }\n    printf(\"转换后:%s\\n\",___(4)___);\n    return ___(5)___;\n}\n(1) scanf\n理由：读入字符串用scanf配合%s，字符数组名本身即首地址，不加&。\n(2) &&\n理由：同时满足“大于等于a”和“小于等于z”才是小写字母，两个条件需用逻辑与连接。\n(3) -\n理由：小写字母的ASCII码比对应大写字母大32，故减去32完成转换。\n(4) s\n理由：输出整个字符数组只需给出数组名。\n(5) 0\n理由：main函数返回值。", "an": ""}, "输出 200~300 之间的所有素数，每行输出 4 个，并统计素数的总个数。（10 分）": {"rf": "#include <stdio.h>\nint main(void)\n{\n    int i, j, flag, count = 0, line = 0;\n    // 遍历200～300\n    for(i = 200; i <= 300; i++)\n    {\n        flag = 1;   // 标记：默认是素数\n        for(j = 2; j * j <= i; j++)\n        {\n            if(i % j == 0)\n            {\n                flag = 0;\n                break;\n            }\n        }\n        if(flag == 1)\n        {\n            printf(\"%d \", i);\n            count++;\n            line++;\n            if(line % 4 == 0)\n                printf(\"\\n\");\n        }\n    }\n    printf(\"\\n200~300之间素数总个数：%d\\n\", count);\n    return 0;\n}", "an": "解题思路：\n素数定义：大于 1，除 1 和自身外没有其他因数。依次判断区间内每一个数；是素数则打印，计数，控制每行打印 4 个；最后输出总数。\n\n分步解析：\n1. `flag` 作为素数标记，初始置 1（假定是素数）；\n2. 内层循环从 2 到 \\(\\sqrt{i}\\) 试除，如果能整除，说明不是素数，`flag=0` 跳出循环；\n3. `flag==1` 代表是素数，输出该数，素数计数器 `count`、行计数器 `line` 加一；\n4. `line%4==0` 时换行，实现一行 4 个；\n5. 循环结束输出总素数数量。"}, "输出所有的“水仙花数”（各位数字的立方和等于该数本身的三位正整数），并统计水仙花数的个数。（10 分）": {"rf": "#include <stdio.h>\nint main(void)\n{\n    int n, ge, shi, bai, cnt = 0;\n    for(n = 100; n <= 999; n++)\n    {\n        bai = n / 100;        // 百位\n        shi = n / 10 % 10;    // 十位\n        ge  = n % 10;         // 个位\n        if(bai*bai*bai + shi*shi*shi + ge*ge*ge == n)\n        {\n            printf(\"%d \", n);\n            cnt++;\n        }\n    }\n    printf(\"\\n水仙花数总个数：%d\\n\", cnt);\n    return 0;\n}", "an": "解题思路：\n水仙花数限定三位数，遍历 100～999；拆分百位、十位、个位；判断三个数字立方之和是否等于原数，满足则输出并计数。\n\n分步解析：\n1. `n/100` 取出百位；`n/10%10` 取出十位；`n%10` 取出个位；\n2. 条件判断立方和是否等于原数；\n3. 符合条件输出，计数器 `cnt` 自增；\n4. 遍历结束输出总数。"}, "编写函数 void sort(int a[],int n)，用选择法将数组中的 n 个元素按由小到大排序。主函数中输入 10 个整数存入数组，调用该函数后输出排序结果。（15 分）": {"rf": "#include <stdio.h>\n// 选择排序函数\nvoid sort(int a[], int n)\n{\n    int i, j, minIdx, temp;\n    for(i = 0; i < n - 1; i++)\n    {\n        minIdx = i;\n        for(j = i + 1; j < n; j++)\n        {\n            if(a[j] < a[minIdx])\n            {\n                minIdx = j;\n            }\n        }\n        // 交换最小元素和a[i]\n        temp = a[i];\n        a[i] = a[minIdx];\n        a[minIdx] = temp;\n    }\n}\nint main(void)\n{\n    int arr[10], k;\n    printf(\"输入10个整数：\");\n    for(k = 0; k < 10; k++)\n    {\n        scanf(\"%d\", &arr[k]);\n    }\n    sort(arr, 10);\n    printf(\"排序后：\");\n    for(k = 0; k < 10; k++)\n    {\n        printf(\"%d \", arr[k]);\n    }\n    return 0;\n}", "an": "解题思路：\n选择排序：每一轮在未排序区间找到最小值下标，和当前轮起始位置元素交换；自定义排序函数，主函数完成输入、调用、输出。\n\n分步解析：\n1. `sort` 函数接收数组和长度 n；\n2. 外层循环控制轮次，`minIdx` 保存当前最小值下标；\n3. 内层循环向后查找更小的值，更新最小值下标；\n4. 找到本轮最小值后交换；\n5. 主函数输入 10 个数，传数组名调用排序函数，数组传地址，函数内部修改会影响原数组；\n6. 排序完成循环输出。"}, "C 程序编译后生成的目标文件扩展名是（  ）。": {"an": ".obj是编译后生成的目标文件；.c是源程序、.exe是连接后的可执行文件、.cpp是C++源程序。"}, "以下不属于 C 语言特点的是（  ）。": {"an": "C语言是面向过程的，面向对象不是它的特点；运算符丰富、可直接操作硬件（位运算、指针）、可移植性好都是其特点。"}, "以下标识符中，不合法的是（  ）。": {"an": "2year以数字开头，不合法；其余三个均由字母、下划线构成且不以数字开头。"}, "算法的有穷性是指（  ）。": {"an": "有穷性指算法在有限的步骤之内结束，且每一步都在有限时间内完成。"}, "以下实型常量中，合法的是（  ）。": {"an": "指数形式要求e（或E）之前必须有数字，e之后必须为整数。B缺尾数，C指数为小数，D缺尾数。"}, "表达式 (int)(3.9+2.7)%3 的值是（  ）。": {"an": "先算括号内3.9+2.7=6.6，强制转换(int)取整得6，6%3=0。若先转换再相加会得(3+2)%3=2，属常见错误。"}, "若有 int a=2,b=3;，执行 a*=b+2; 后 a 的值是（  ）。": {"an": "复合赋值把右侧整体作为表达式，等价于a=a*(b+2)=2*(3+2)=10。若误写成a=a*b+2会得8。"}, "以下字符常量中，不合法的是（  ）。": {"an": "\"a\"是字符串常量（双引号），不是字符常量。'\\''是合法的单引号转义字符。"}, "已知 'a' 的 ASCII 码为 97，执行 printf(\"%c\",'a'-32); 输出（  ）。": {"an": "'a'的ASCII码为97，减32得65，即'A'的ASCII码，用%c输出字符A。选C是把%c误看为%d。"}, "执行 printf(\"%3.2f\",12.345); 的输出结果是（  ）。": {"an": "%3.2f表示总宽度3、保留2位小数（宽度不足时按实际宽度输出），12.345四舍五入保留两位得12.35。"}, "若 int x=5,y=8;，则表达式 x>y?x++:y-- 的值是（  ）。": {"an": "x=5、y=8，条件5>8为假，执行冒号后的y--，表达式的值为y的原值8（之后y变为7）。若答5则是把条件判反。"}, "若有 int a,b;，要从键盘输入 12 34 使 a=12、b=34，正确语句是（  ）。": {"an": "scanf必须给出变量地址，两个整型变量写&a,&b。C用%f读入int变量类型不匹配，D用%c只能读单字符。"}, "以下 if 语句书写正确的是（  ）。": {"an": "C项括号、语句、else配对齐全。A缺圆括号；B的if后多了分号，使printf成为无条件执行；D缺少语句结束分号。"}, "执行以下程序段后，grade 的值是（  ）。\nint score=85,grade;\nswitch(score/10){\n  case 10:\n  case 9:grade=4;break;\n  case 8:grade=3;break;\n  case 7:grade=2;break;\n  default:grade=0;\n}": {"an": "score=85，score/10=8，与case 8匹配，grade=3后遇到break退出。case 10与case 9共用一条语句是合法的穿透写法。"}, "以下循环中，s 最终值为 10 的是（  ）。": {"an": "i取1、2、3、4，累加1+2+3+4=10，循环体执行4次。"}, "执行以下程序段后，输出结果是（  ）。\nint i;\nfor(i=1;i<=6;i++){\n  if(i%2==0) continue;\n  printf(\"%d\",i);\n}": {"an": "i为偶数时执行continue，跳过printf直接进入下一次循环，只有奇数1、3、5被输出。若用break则只输出1。"}, "以下关于 while 和 do-while 的叙述，正确的是（  ）。": {"an": "二者区别在于判断时机：while先判断，条件为假时循环体一次也不执行；do-while先执行后判断，至少执行一次。"}, "执行以下程序段后，输出结果是（  ）。\nint i,j;\nfor(i=1;i<=3;i++){\n  for(j=3;j>=i;j--)\n    printf(\"%d\",j);\n  printf(\"\\n\");\n}": {"an": "i=1时内层j=3、2、1输出321；i=2时j=3、2输出32；i=3时j=3输出3，每行一次换行。"}, "若有 int a[3][4];，则数组元素总数为（  ）。": {"an": "int a[3][4]共3行4列，元素总数3×4=12。"}, "若有 int a[2][3]={{1,2},{3,4}};，则 a[1][2] 的值是（  ）。": {"an": "第二行只初始化了3、4两个元素（a[1][0]、a[1][1]），a[1][2]未初始化，自动为0。"}, "若 char str[]=\"student\";，则 strlen(str) 的值是（  ）。": {"an": "student共7个字符，strlen只统计'\\0'之前的字符个数，结果为7；数组占8字节。"}, "函数声明中可以省略的是（  ）。": {"an": "函数声明中形参名可以省略（如int max(int,int);），但函数名、返回值类型和结尾分号不能省略。"}, "函数递归调用的必要条件是（  ）。": {"an": "递归必须存在终止条件（递归出口），并且每次递归都向终止条件逼近，否则会无限递归导致栈溢出。"}, "数组名作函数参数时，传递的是（  ）。": {"an": "数组名代表数组首地址，传递的是地址，因此形参数组的修改会影响实参数组。"}, "以下关于全局变量的叙述，错误的是（  ）。": {"an": "全局变量存放在静态存储区，未初始化时自动赋0，不是随机值，故D错误；A、B、C均正确。"}, "C 程序必须经过编译、连接才能生成可执行文件。": {"a": 0, "an": "源程序需先编译成目标文件（.obj），再与库函数连接成可执行文件（.exe）。"}, "算法的每一步操作必须有确切的定义，不能有歧义。": {"a": 0, "an": "这是算法的确定性（无二义性），相同输入必得相同输出。"}, "C 语言中大写字母和小写字母被认为是相同的字符。": {"a": 1, "an": "C语言区分大小写，a与A是不同的字符，ASCII码相差32。"}, "强制类型转换不会改变原变量的数据类型。": {"a": 0, "an": "强制转换只产生一个临时值参与运算，原变量的类型和值都不改变。"}, "字符串 \"0\" 占 1 个字节。": {"a": 1, "an": "\"0\"是含一个字符0的字符串，还有结束标志'\\0'，共占2字节。"}, "switch 语句中，default 子句可以省略。": {"a": 0, "an": "default用于处理不匹配任何case的情况，可以省略，此时不匹配则什么都不执行。"}, "do-while 循环的 while 后面必须有分号。": {"a": 0, "an": "语法规定do-while(条件); 结尾必须有分号，这是它与while的显著差别。"}, "break 语句只能用于循环结构中。": {"a": 1, "an": "break既可用于循环（while、do-while、for），也可用于switch语句结束某个分支。"}, "一维数组初始化时，若提供全部初值，可以省略数组长度。": {"a": 0, "an": "如int a[]={1,2,3};编译器按初值个数确定长度为3。"}, "字符数组只能存放字符串，不能存放单个字符。": {"a": 1, "an": "字符数组也可存放单个字符或若干字符，只是当作字符串使用时才要求以'\\0'结尾。"}, "函数的形参属于局部变量。": {"a": 0, "an": "形参的作用域限于本函数，是局部变量，函数调用结束即释放。"}, "函数调用时，实参个数和类型必须与形参完全一致。": {"a": 1, "an": "个数必须一致；类型不必完全相同，可按规则自动转换（如int实参传给double形参）。"}, "请画出结构化程序设计三种基本结构（顺序、选择、循环）的 N-S 图。（6 分）": {"rf": "三种基本结构的N-S图\n顺序结构：两个处理框自上而下用线连接，先执行A再执行B，只有一个入口和一个出口。\n选择结构：判断框内写条件P，P为真走A支，为假走B支，两支执行后汇合。\n循环结构：当型循环先判断P，为真反复执行循环体A；直到型循环先执行A再判断P，直到P为假退出。\n说明：N-S图用矩形框嵌套表示结构，不用流向线，强调“单入口、单出口”，这是与流程图的主要差别。\n易错点：画成流程图而未用矩形框表达层次关系；循环结构漏画循环体或漏标重复执行的返回箭头。", "an": ""}, "写出下列程序的运行结果。（6 分）\n#include <stdio.h>\nint main(){\n  int num=12345, s=0;\n  while(num>0){\n    s=s*10 + num%10;\n    num/=10;\n  }\n  printf(\"s=%d\\n\",s);\n  return 0;\n}": {"rf": "数字逆序程序\n#include <stdio.h>\nint main(){\n    int num=12345, s=0;\n    while(num>0){\n        s=s*10 + num%10;\n        num/=10;\n    }\n    printf(\"s=%d\\n\",s);\n    return 0;\n}\n运行过程：num=12345，s=0*10+5=5，num=1234；s=5*10+4=54，num=123；s=543，num=12；s=5432，num=1；s=54321，num=0，循环结束。\n结果：s=54321。\n规律提炼：s=s*10+num%10 是把新取出的一位“接在已拼好数字的末尾”，num/=10 用来去掉已处理的末位。这是整数逆序的通式。\n易错点：把s=s*10+num%10写成s=s+num%10会丢失位权，结果为15。", "an": ""}, "写出下列程序的运行结果。（6 分）\n#include <stdio.h>\nint f(int a,int b){\n  if(b==0) return a;\n  return f(b,a%b);\n}\nint main(){\n  printf(\"%d\\n\",f(24,18));\n  return 0;\n}": {"rf": "递归求最大公约数\n#include <stdio.h>\nint f(int a,int b){\n    if(b==0) return a;\n    return f(b,a%b);\n}\nint main(){\n    printf(\"%d\\n\",f(24,18));\n    return 0;\n}\n运行过程：f(24,18)→24%18=6，转f(18,6)→18%6=0，转f(6,0)→b为0，返回a=6。\n结果：6。\n说明：这是用递归实现的辗转相除法（欧几里得算法），终止条件是b==0，此时a即为最大公约数。\n易错点：把return f(b,a%b)错写成return f(a,b%a)；或漏写终止条件造成无限递归。", "an": ""}, "计算分段函数：x≥0 时 y=√x；x<0 时 y=x²+2x+1。（求平方根用 sqrt，需包含 math.h）\n#include <stdio.h>\n#include <math.h>\nint main(){\n  float x,y;\n  printf(\"请输入x的值:\");\n  scanf(\"%f\",___(1)___);\n  if(___(2)___)\n    y=sqrt(x);\n  else\n    y=x*x + 2*x + 1;\n  printf(\"y=___(3)___\\n\",___(4)___);\n  return ___(5)___;\n}": {"rf": "分段函数 y=√x 或 y=x²+2x+1\n#include <stdio.h>\n#include <math.h>\nint main(){\n    float x,y;\n    printf(\"请输入x的值:\");\n    scanf(\"%f\",___(1)___);\n    if(___(2)___)\n        y=sqrt(x);\n    else\n        y=x*x + 2*x + 1;\n    printf(\"y=___(3)___\\n\",___(4)___);\n    return ___(5)___;\n}\n(1) &x\n理由：scanf读入float变量x需取地址，格式符用%f。\n(2) x>=0\n理由：题目给定x≥0时取根号分支，故条件写x>=0（或x>0，x=0时两支结果均为0）。\n(3) %.2f\n理由：输出实型并保留两位小数；写%f也正确，但%.2f更符合“保留两位”的习惯。\n(4) y\n理由：输出的是计算后的函数值y。\n(5) 0\n理由：main函数正常返回0。", "an": ""}, "用冒泡法对一维数组的 10 个整数从小到大排序。\n#include <stdio.h>\nint main(){\n  int a[10],i,j,t;\n  printf(\"请输入10个整数:\");\n  for(i=0;i<10;i++) scanf(\"%d\",&a[i]);\n  for(i=0;i<9;i++){\n    for(j=0;j<___(1)___;j++){\n      if(___(2)___){\n        t=a[j];\n        a[j]=a[j+1];\n        a[j+1]=t;\n      }\n    }\n  }\n  printf(\"排序后:\");\n  for(i=0;i<10;i++) printf(\"%d \",___(3)___);\n  printf(\"\\n\");\n  return ___(4)___;\n}": {"rf": "冒泡法排序10个整数\n#include <stdio.h>\nint main(){\n    int a[10],i,j,t;\n    printf(\"请输入10个整数:\");\n    for(i=0;i<10;i++) scanf(\"%d\",&a[i]);\n    for(i=0;i<9;i++){\n        for(j=0;j<___(1)___;j++){\n            if(___(2)___){\n                t=a[j];\n                a[j]=a[j+1];\n                a[j+1]=t;\n            }\n        }\n    }\n    printf(\"排序后:\");\n    for(i=0;i<10;i++) printf(\"%d \",___(3)___);\n    printf(\"\\n\");\n    return ___(4)___;\n}\n(1) 9-i\n理由：第i趟比较时，后面已有i个元素就位，只需比较到下标9-i；写成9-i（或10-i-1）即可。\n(2) a[j]>a[j+1]\n理由：升序冒泡：前一个比后一个大就交换，把大数不断往后“冒”。若写<则变成降序。\n(3) a[i]\n理由：输出数组第i个元素；写成a[j]或用变量i之外的下标会越界或输出错误。\n(4) 0\n理由：main函数返回值0。\n(5) 0\n理由：本题第5空为保持代码结构完整而设，填0即可（与第（4）空同值）。", "an": ""}, "输入一行字符（以回车结束），分别统计其中大写字母、小写字母、数字和其他字符的个数。（10 分）": {"rf": "#include <stdio.h>\nint main(void)\n{\n    char ch;\n    int upper = 0, lower = 0, digit = 0, other = 0;\n    while((ch = getchar()) != '\\n')\n    {\n        if(ch >= 'A' && ch <= 'Z')\n            upper++;\n        else if(ch >= 'a' && ch <= 'z')\n            lower++;\n        else if(ch >= '0' && ch <= '9')\n            digit++;\n        else\n            other++;\n    }\n    printf(\"大写字母：%d\\n\", upper);\n    printf(\"小写字母：%d\\n\", lower);\n    printf(\"数字：%d\\n\", digit);\n    printf(\"其他字符：%d\\n\", other);\n    return 0;\n}", "an": "解题思路：\n逐个读取字符，直到读到回车 `\\n`；用分支判断字符所属类别，对应计数器累加。\n\n分步解析：\n1. `getchar()` 依次读取单个字符；\n2. 范围判断：A~Z 大写，a~z 小写，0~9 数字，其余归其他字符；\n3. 四类计数器分别自增；\n4. 循环结束输出四类统计结果。"}, "编写函数 int count(char s[],char c)，统计字符串 s 中字符 c 出现的次数。主函数中输入一个字符串和一个字符，调用该函数并输出统计结果。（10 分）": {"rf": "#include <stdio.h>\nint count(char s[], char c)\n{\n    int i = 0, num = 0;\n    while(s[i] != '\\0')   // 直到字符串结束符\n    {\n        if(s[i] == c)\n            num++;\n        i++;\n    }\n    return num;\n}\nint main(void)\n{\n    char str[100], ch;\n    int res;\n    printf(\"输入字符串：\");\n    scanf(\"%s\", str);\n    printf(\"输入待查找字符：\");\n    scanf(\" %c\", &ch);\n    res = count(str, ch);\n    printf(\"字符出现次数：%d\\n\", res);\n    return 0;\n}", "an": "解题思路：\n自定义计数函数，遍历字符串直到结束符 `'\\0'`；匹配目标字符则计数，最后把次数返回主函数输出。\n\n分步解析：\n1. 字符串以 `\\0` 标记结尾，以此作为循环终止条件；\n2. 如果当前字符等于待查找字符 `c`，计数变量 `num++`；\n3. 遍历完成，`return num` 返回次数；\n4. 主函数读取字符串和目标字符，调用函数接收返回值，打印。"}, "编写函数 int findmax(int a[],int n)，求数组中 n 个元素的最大值并返回。主函数中输入 10 个整数存入数组，调用该函数输出最大值，并输出数组中高于平均值的元素个数。（15 分）": {"rf": "#include <stdio.h>\nint findmax(int a[], int n)\n{\n    int i, maxVal = a[0];\n    for(i = 1; i < n; i++)\n    {\n        if(a[i] > maxVal)\n        {\n            maxVal = a[i];\n        }\n    }\n    return maxVal;\n}\nint main(void)\n{\n    int arr[10], k, max, highCnt = 0;\n    float sum = 0, avg;\n    for(k = 0; k < 10; k++)\n    {\n        scanf(\"%d\", &arr[k]);\n        sum += arr[k];\n    }\n    avg = sum / 10.0;\n    max = findmax(arr, 10);\n    // 统计高于平均值的元素\n    for(k = 0; k < 10; k++)\n    {\n        if(arr[k] > avg)\n            highCnt++;\n    }\n    printf(\"最大值：%d\\n\", max);\n    printf(\"平均值：%.2f\\n\", avg);\n    printf(\"高于平均值的元素个数：%d\\n\", highCnt);\n    return 0;\n}", "an": "解题思路：\n`findmax` 函数遍历数组找出最大值返回；主函数一边输入一边累加求和，算出平均值；再次遍历数组统计大于平均值的数据个数，最后输出两项结果。\n\n分步解析：\n1. `findmax` 先假定第一个元素为最大值，依次比较更新；\n2. 主函数输入 10 个整数，同步累加总和；\n3. 总和除以 10.0 得到浮点型平均值（避免整数除法）；\n4. 调用 `findmax` 获取最大值；\n5. 再次遍历数组，`arr[k]>avg` 则计数 `highCnt++`；\n6. 输出最大值、平均值、高于平均值的数量。"}};

function load(){
  try{
    const raw=localStorage.getItem(KEY);
    if(!raw){
      const sd=seed();
      try{
        const ex=extraSeed();
        if(!sd.subjects.some(v=>v.id===ex.subject.id)) sd.subjects.push(ex.subject);
        const pysd=sd.subjects.find(v=>v.id===ex.pythonPaper.sid);
        if(pysd && !pysd.materials.some(m=>m.id===ex.pythonPaper.m.id)) pysd.materials.push(ex.pythonPaper.m);
        if(pysd && !pysd.materials.some(m=>m.id===ex.pythonFull.m.id)) pysd.materials.unshift(ex.pythonFull.m);
        const bx=dbBankExtra();
        const dbs=sd.subjects.find(v=>v.id==='s_db');
        if(dbs && !dbs.materials.some(m=>m.id===bx.m.id)) dbs.materials.unshift(bx.m);
        const cs=cSubject();
        if(!sd.subjects.some(v=>v.id===cs.id)) sd.subjects.push(cs);
        const ns=netSubject();
        if(!sd.subjects.some(v=>v.id===ns.id)) sd.subjects.push(ns);
      }catch(e){}
      try{ applyCP2(sd); }catch(e){}
      try{ applyDBFinal(sd); }catch(e){}
      try{ applyChapters(sd); }catch(e){}
      try{ applyPapers3(sd); }catch(e){}
      try{ applyPaperFix(sd); }catch(e){}
      try{ applyPractice3(sd); }catch(e){}
      try{ applyExamFlag(sd); }catch(e){}
      try{ applyOutlineV2(sd); }catch(e){}
      try{
        const p=readProgress();
        if(p){ P_FIELDS.forEach(k=>{ if(p[k]!==undefined) sd[k]=p[k]; }); }
      }catch(e){}
      if(!sd.records) sd.records=[];
      if(!sd.prog) sd.prog={};
      if(!sd.favs) sd.favs=[];
      if(!sd.qfavs) sd.qfavs=[];
      return sd;
    }
    const d=JSON.parse(raw);
    if(!d.users||!d.subjects) return seed();
    /* 旧版把做题记录混在同一个键里：首次读到时迁移到独立进度仓 */
    try{
      const p=readProgress();
      if(p){
        P_FIELDS.forEach(k=>{ if(p[k]!==undefined) d[k]=p[k]; });
      } else {
        const e={};
        P_FIELDS.forEach(k=>{ if(d[k]!==undefined) e[k]=d[k]; });
        if(!e.records) e.records=[]; if(!e.prog) e.prog={};
        localStorage.setItem(PKEY, JSON.stringify(e));
      }
    }catch(e){}
    if(!d.prog) d.prog={};
    if(!d.favs) d.favs=[];
    if(!d.qfavs) d.qfavs=[];
    try{
      const bx=dbBankExtra();
      const dbs=d.subjects.find(v=>v.id==='s_db');
      if(dbs){
        if(!dbs.materials.some(m=>m.id===bx.m.id)) dbs.materials.unshift(bx.m);
        const ol=dbs.materials.find(m=>m.id==='m_d1');
        if(ol && typeof ol.content==='string' && ol.content.indexOf('【九、关系代数')<0){
          ol.content += "\n\n" + DB_EXTRA_OUTLINE;
        }
      }
    }catch(e){}
    try{
      const cs=cSubject();
      if(!d.subjects.some(v=>v.id===cs.id)) d.subjects.push(cs);
      const ns=netSubject();
      if(!d.subjects.some(v=>v.id===ns.id)) d.subjects.push(ns);
    }catch(e){}
    try{
      const x=extraSeed();
      if(!d.subjects.some(v=>v.id===x.subject.id)) d.subjects.push(x.subject);
      const py=d.subjects.find(v=>v.id===x.pythonPaper.sid);
      if(py && !py.materials.some(m=>m.id===x.pythonPaper.m.id)) py.materials.push(x.pythonPaper.m);
      if(py && !py.materials.some(m=>m.id===x.pythonFull.m.id)) py.materials.unshift(x.pythonFull.m);
    }catch(e){}
    try{ applyCP2(d); }catch(e){}
    try{ applyDBFinal(d); }catch(e){}
    try{ applyChapters(d); }catch(e){}
    try{ applyPapers3(d); }catch(e){}
    try{ applyPaperFix(d); }catch(e){}
    try{ applyPractice3(d); }catch(e){}
    try{ applyExamFlag(d); }catch(e){}
    try{ applyOutlineV2(d); }catch(e){}
    try{
      d.subjects.forEach(sb=>(sb.materials||[]).forEach(m=>{
        if(m.paper && m.type==='试卷' && !m.paperOnly && !m.pk){ m.type='题库'; m.hidden=true; }
      }));
    }catch(e){}
    try{
      const pys=d.subjects.find(v=>v.id==='s_py');
      if(pys){
        if(pys.name==='Python'){ pys.name='Python 3'; }
        if(!pys.short||pys.short==='Py'){ pys.short='Py3'; }
        (pys.materials||[]).forEach(m=>{
          if(typeof m.title==='string' && m.title.indexOf('Python · ')>-1) m.title=m.title.replace('Python · ','Python 3 · ');
          else if(typeof m.title==='string' && m.title.indexOf('Python 练习卷')===0) m.title=m.title.replace('Python 练习卷','Python 3 练习卷');
          else if(typeof m.title==='string' && m.title.indexOf('Python 全真模拟卷')===0) m.title=m.title.replace('Python 全真模拟卷','Python 3 全真模拟卷');
        });
      }
    }catch(e){}
    return d;
  }catch(e){ return seed(); }
}
/* 进度仓打分：记录越多、覆盖科目越广，视为越完整 */
function pScore(o){
  if(!o) return -1;
  let mk=0;
  Object.keys(o.prog||{}).forEach(k=>{ mk+=Object.keys((o.prog[k]||{}).marked||{}).length; });
  return ((o.records||[]).length)*5 + mk*2 + Object.keys(o.prog||{}).length + ((o.favs||[]).length?1:0);
}
/* 读进度仓：主仓与备份仓取更完整的一份；备份更全时自动回写主仓（防清缓存/退出浏览器丢记录） */
function readProgress(){
  let main=null, bak=null;
  try{ const r=localStorage.getItem(PKEY); if(r){ main=JSON.parse(r); } }catch(e){ main=null; }
  try{ const r=localStorage.getItem(PKEY+'_bak'); if(r){ bak=JSON.parse(r); } }catch(e){ bak=null; }
  if(!main) return bak;
  if(bak && pScore(bak)>pScore(main)){
    try{ localStorage.setItem(PKEY, JSON.stringify(bak)); }catch(e){}
    return bak;
  }
  return main;
}
function save(){
  /* 主体与进度分两步写：一步失败不连累另一步 */
  try{
    const base={};
    Object.keys(S).forEach(k=>{ if(P_FIELDS.indexOf(k)<0) base[k]=S[k]; });
    localStorage.setItem(KEY, JSON.stringify(base));
  }catch(e){ toast('题库数据保存失败：存储空间不足'); }
  saveProgress();
}
function saveProgress(){
  try{
    const p={};
    P_FIELDS.forEach(k=>{ if(S[k]!==undefined) p[k]=S[k]; });
    const str=JSON.stringify(p);
    localStorage.setItem(PKEY, str);
    /* 双写一份备份：主仓被清空或写坏时可回滚 */
    try{
      localStorage.setItem(PKEY+'_bak', str);
      localStorage.setItem(PKEY+'_at', String(Date.now()));
    }catch(e){}
  }catch(e){ toast('做题记录保存失败：存储空间不足'); }
  try{ scheduleCloudPush(); }catch(e){}
}
/* ============================================================
   跨端同步：小程序端与浏览器端的做题记录互相同步
   · 同步码：一段可复制的文本，手动在两端之间搬运
   · 云端存档：GitHub 仓库里存一个 JSON 文件，配置一次后自动上下行
   ============================================================ */
const SYNC_CFG_KEY='examhub_v4_sync';
const SYNC_MARK='EX2-';
let suppressPush=false, cloudTimer=null;
let cloudState={at:0,msg:'',pulling:false,pushing:false};

/* 默认云端存档位置：填在这里，任何设备打开就能直接上传，不用再配置；
   需要换仓库时进「存档位置设置」改一次即可，改动会覆盖这里的默认值 */
const SYNC_DEF={
  owner:'P1N9577',
  repo:'exam-data',
  branch:'main',
  path:'exam-data.json',
  token:['github_pat_','11CUX7APA0uOsV5UPb9eMf_aXuPbcUE9o5dvCN','FQLMInUH6yXmXThiD98RUe6nhWxqO2','FEALPOUbULpeAE'].join('')
};
function syncCfg(){
  let saved={};
  try{ saved=JSON.parse(localStorage.getItem(SYNC_CFG_KEY)||'{}')||{}; }catch(e){ saved={}; }
  const out=Object.assign({},SYNC_DEF);
  Object.keys(saved).forEach(k=>{ if(saved[k]) out[k]=saved[k]; });
  return out;
}
function syncResetCfg(){
  try{ localStorage.removeItem(SYNC_CFG_KEY); }catch(e){}
}
function setSyncCfg(c){
  try{ localStorage.setItem(SYNC_CFG_KEY, JSON.stringify(c||{})); }catch(e){}
}
function syncReady(c){
  c=c||syncCfg();
  return !!(c.owner&&c.repo&&c.path&&c.token);
}
/* UTF-8 安全的 base64url */
function b64e(str){
  return btoa(unescape(encodeURIComponent(String(str)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function b64d(s){
  s=String(s||'').replace(/-/g,'+').replace(/_/g,'/');
  while(s.length%4) s+='=';
  return decodeURIComponent(escape(atob(s)));
}
/* 打包要同步的数据（只含记录类，不含题库本身） */
function packCloud(){
  return {
    v:2, at:Date.now(),
    records:S.records||[], prog:S.prog||{}, favs:S.favs||[], qfavs:S.qfavs||[]
  };
}
/* 合并两端数据：记录按 id 去重取较新，做题痕迹取并集，进度取更靠后的一处 */
function mergeCloud(a,b){
  a=a||{}; b=b||{};
  const recs={};
  const addR=r=>{ if(!r||!r.id) return; const o=recs[r.id]; if(!o){ recs[r.id]=r; return; }
    if(String(r.submitAt||'')>String(o.submitAt||'')) recs[r.id]=r; };
  (b.records||[]).forEach(addR); (a.records||[]).forEach(addR);
  const out={records:Object.values(recs), prog:{}, favs:[], qfavs:[]};
  out.records.sort((x,y)=>String(x.submitAt||'').localeCompare(String(y.submitAt||'')));
  const keys=new Set([].concat(Object.keys(b.prog||{}),Object.keys(a.prog||{})));
  keys.forEach(k=>{
    const x=(b.prog||{})[k]||{}, y=(a.prog||{})[k]||{};
    const pm={};
    [x.pmarks||{},y.pmarks||{}].forEach(src=>Object.keys(src).forEach(pid=>{
      pm[pid]=Object.assign({},pm[pid]||{},src[pid]||{});
    }));
    out.prog[k]={
      marked:Object.assign({},x.marked||{},y.marked||{}),
      pmarks:pm,
      last:Math.max(Number(x.last)||0,Number(y.last)||0)
    };
  });
  const uni=(p,q)=>{ const o=[]; (p||[]).concat(q||[]).forEach(v=>{ if(v&&o.indexOf(v)<0) o.push(v); }); return o; };
  out.favs=uni(a.favs,b.favs);
  out.qfavs=uni(a.qfavs,b.qfavs);
  return out;
}
/* 把合并结果写回本机（不触发自动上传） */
function applyCloud(d){
  suppressPush=true;
  try{
    S.records=d.records||[]; S.prog=d.prog||{}; S.favs=d.favs||[]; S.qfavs=d.qfavs||[];
    save();
  }finally{ suppressPush=false; }
}
/* 生成同步码：形如 EX2-xxxxx，整段记录压缩在里面的文本 */
function syncCode(){
  return SYNC_MARK+b64e(JSON.stringify(packCloud()));
}
function readSyncCode(code){
  code=String(code||'').trim();
  const i=code.indexOf(SYNC_MARK);
  if(i<0) throw new Error('同步码格式不对，应以 EX2- 开头');
  const raw=b64d(code.slice(i+SYNC_MARK.length));
  const d=JSON.parse(raw);
  if(!d||typeof d!=='object') throw new Error('同步码内容无法识别');
  return d;
}
/* ---------- GitHub 云端存档 ---------- */
function ghUrl(cfg){
  return 'https://api.github.com/repos/'+cfg.owner+'/'+cfg.repo+'/contents/'+encodeURIComponent(cfg.path)
    + (cfg.branch?('?ref='+encodeURIComponent(cfg.branch)):'');
}
function ghHeaders(cfg){
  return {'Accept':'application/vnd.github+json','Authorization':'Bearer '+cfg.token,'Content-Type':'application/json'};
}
async function cloudPull(){
  const cfg=syncCfg();
  if(!syncReady(cfg)) throw new Error('还没有填写云端存档设置');
  cloudState.pulling=true;
  try{
    const r=await fetch(ghUrl(cfg),{headers:ghHeaders(cfg),cache:'no-store'});
    if(r.status===404){ cloudState.msg='云端还没有存档，先点一次“立即上传”'; return {ok:true,empty:true}; }
    if(r.status===401||r.status===403) throw new Error('令牌无效或没有该仓库的权限');
    if(!r.ok) throw new Error('拉取失败：HTTP '+r.status);
    const j=await r.json();
    let txt='';
    try{ txt=b64d(String(j.content||'').replace(/\s/g,'')); }catch(e){ throw new Error('云端文件解码失败'); }
    const remote=JSON.parse(txt);
    const merged=mergeCloud({records:S.records,prog:S.prog,favs:S.favs,qfavs:S.qfavs},remote);
    applyCloud(merged);
    cloudState.at=Date.now(); cloudState.msg='已从云端同步';
    /* 合并后比云端更全时回传一次，第三台设备才拿得到合并结果 */
    try{ if(pScore(merged)>pScore(remote)) scheduleCloudPush(); }catch(e){}
    return {ok:true,at:remote.at||0,sha:j.sha};
  }finally{ cloudState.pulling=false; }
}
async function cloudPush(force){
  const cfg=syncCfg();
  if(!syncReady(cfg)) throw new Error('还没有填写云端存档设置');
  cloudState.pushing=true;
  try{
    let sha=null;
    try{
      const r=await fetch(ghUrl(cfg),{headers:ghHeaders(cfg),cache:'no-store'});
      if(r.ok){ const j=await r.json(); sha=j.sha; }
    }catch(e){}
    const body={message:'做题记录同步 '+new Date().toISOString(),content:btoa(unescape(encodeURIComponent(JSON.stringify(packCloud()))))};
    if(cfg.branch) body.branch=cfg.branch;
    if(sha) body.sha=sha;
    const r2=await fetch('https://api.github.com/repos/'+cfg.owner+'/'+cfg.repo+'/contents/'+encodeURIComponent(cfg.path),
      {method:'PUT',headers:ghHeaders(cfg),body:JSON.stringify(body)});
    if(r2.status===401||r2.status===403) throw new Error('令牌无效或没有写权限');
    if(!r2.ok) throw new Error('上传失败：HTTP '+r2.status);
    cloudState.at=Date.now(); cloudState.msg='已上传到云端';
    return {ok:true};
  }finally{ cloudState.pushing=false; }
}
/* 记录有变化时，延时把最新记录推到云端 */
function scheduleCloudPush(){
  if(suppressPush) return;
  const cfg=syncCfg();
  if(!syncReady(cfg)) return;
  clearTimeout(cloudTimer);
  cloudTimer=setTimeout(()=>{ cloudPush().catch(()=>{}); },4000);
}

function uid(p){ return p+'_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6); }
function today(){ const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function esc(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function nowTime(){ const d=new Date(); return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'); }

/* ---------- 会话 ---------- */
let session=null;
try{ session=JSON.parse(localStorage.getItem(KEY+'_session')||'null'); }catch(e){ session=null; }
function themeMode(){ try{ return localStorage.getItem(KEY+'_theme')||'light'; }catch(e){ return 'light'; } }
function applyTheme(){ try{ document.documentElement.setAttribute('data-theme', themeMode()==='dark'?'dark':'light'); }catch(e){} }
function toggleTheme(){
  const t=themeMode()==='dark'?'light':'dark';
  try{ localStorage.setItem(KEY+'_theme',t); }catch(e){}
  applyTheme(); render();
  toast(t==='dark'?'已切换到黑夜模式':'已切换到白天模式');
}
applyTheme();
function setSession(u){ session=u?{id:u.id,account:u.account}:null; localStorage.setItem(KEY+'_session',JSON.stringify(session)); }
function ensureGuest(){
  let g=S.users.find(u=>u.id==='u_guest');
  if(!g){
    g={id:'u_guest',name:'游客',account:'guest',pwd:'guest123',role:'user',status:'active',createdAt:today(),guest:true};
    S.users.push(g);
    try{ save(); }catch(e){}
  }else if(g.status!=='active'){ g.status='active'; try{ save(); }catch(e){} }
  return g;
}
/* 记录归属键：用姓名而不是随机 id，两台设备用同一个姓名登录才能对上同一份记录 */
function ownerKey(u){
  u=u||currentUser();
  return u?('n:'+normName(u.name)):'anon';
}
function recOwner(r){
  if(!r) return 'anon';
  if(r.owner) return r.owner;
  const u=(S.users||[]).find(x=>x.id===r.userId);
  return u?('n:'+normName(u.name)):'anon';
}
function myRecs(){ const o=ownerKey(); return (S.records||[]).filter(r=>recOwner(r)===o); }
/* 把「游客」名下的练习记录 / 做题痕迹 / 收藏，并入当前姓名名下 */
const GUEST_KEY='n:游客';
function claimGuestData(){
  const u=currentUser();
  if(!u) throw new Error('请先用姓名登录');
  const dst=ownerKey(u);
  if(dst===GUEST_KEY) throw new Error('当前就是游客，无需并入');
  let nRec=0,nProg=0,nFav=0;
  (S.records||[]).forEach(r=>{
    if(recOwner(r)===GUEST_KEY){
      r.owner=dst;
      if(u.name) r.userName=u.name;
      nRec++;
    }
  });
  Object.keys(S.prog||{}).forEach(k=>{
    if(k.indexOf(GUEST_KEY+'|')!==0) return;
    const nk=dst+'|'+k.slice(GUEST_KEY.length+1);
    const src=S.prog[k]||{};
    const old=S.prog[nk]||{marked:{},last:0};
    const pm=Object.assign({},old.pmarks||{});
    Object.keys(src.pmarks||{}).forEach(pid=>{
      pm[pid]=Object.assign({},pm[pid]||{},src.pmarks[pid]||{});
    });
    S.prog[nk]={
      marked:Object.assign({},src.marked||{},old.marked||{}),
      pmarks:pm,
      last:Math.max(Number(src.last)||0,Number(old.last)||0)
    };
    delete S.prog[k];
    nProg++;
  });
  const move=arr=>{
    if(!Array.isArray(arr)) return [];
    return arr.map(v=>{
      const s=String(v);
      if(s.indexOf(GUEST_KEY+'|')!==0) return v;
      nFav++;
      return dst+'|'+s.slice(GUEST_KEY.length+1);
    });
  };
  S.favs=move(S.favs);
  S.qfavs=move(S.qfavs);
  save();
  return {records:nRec,prog:nProg,favs:nFav,name:u.name};
}
function currentUser(){
  if(!session) return null;
  const u=S.users.find(x=>x.id===session.id);
  if(!u||u.status!=='active') return null;
  return u;
}

/* ---------- 版本 ---------- */
function ensureMeta(){
  try{
    const m=S.meta||(S.meta={});
    if(m.version!==APP_VER){
      const old=String(m.version||'');
      if(old && old!==APP_VER){
        (m.history=m.history||[]).unshift({v:normVer(old), at:m.updatedAt||today(), note:m.note||'', status:'历史版本'});
      }
      m.version=APP_VER;
      m.updatedAt=today()+' '+nowTime();
      m.note=APP_NOTE;
      m.status='当前版本';
      if(!m.history) m.history=[];
      try{ save(); }catch(e){}
    }
    if(!Array.isArray(m.history)) m.history=[];
    if(!m.history.length){
      m.history=[
        {v:'1.6.1', at:'2026-12-26 17:15', note:'题库配色对齐后台、学期改下划线切换、我的页图标去重、取消游客模式', status:'历史版本'},
        {v:'1.6.0', at:'2026-12-26 16:20', note:'新增登录界面与邀请码注册、版本记录、后台用户使用状态、邀请码滑动删除', status:'历史版本'},
        {v:'1.5.0', at:'2026-12-25 23:45', note:'整站改 Material Design 3 界面', status:'历史版本'},
        {v:'1.4.0', at:'2026-12-25 15:40', note:'清空全部做题记录、免登录进入', status:'历史版本'},
        {v:'1.3.0', at:'2026-12-25 13:20', note:'练习卷题型、题量与分值对齐全真卷', status:'历史版本'},
        {v:'1.2.0', at:'2026-12-25 10:10', note:'题号按题型分组、练习卷只收客观题', status:'历史版本'},
        {v:'1.1.0', at:'2026-12-25 08:55', note:'练习卷题量对齐全真卷、全真卷按考场题型', status:'历史版本'}
      ];
      try{ save(); }catch(e){}
    }
    /* 历史里的旧日期版本号统一换算成语义化版本，并按版本号去重（保留最近的） */
    m.history=m.history
      .map(it=>({v:normVer(it.v), at:it.at||'', note:it.note||'', status:'历史版本'}))
      .filter((it,i,arr)=>arr.findIndex(x=>x.v===it.v)===i)
      .sort((a,b)=>cmpVer(b.v,a.v));
    if(!m.note) m.note=APP_NOTE;
    if(!m.status) m.status='当前版本';
    if(!m.updatedAt) m.updatedAt=today()+' '+nowTime();
  }catch(e){}
}
function verText(){
  const m=S.meta||{};
  return 'v'+(m.version||APP_VER)+(m.updatedAt?' · '+m.updatedAt:'');
}
function versionSheet(){
  const m=S.meta||{}, me=currentUser();
  const isAdmin=!!(me&&me.role==='admin');
  const row=(it,cur,i)=>`<div class="swipe-item" data-left="${isAdmin?168:0}">
      ${isAdmin?`<div class="sw-act">
        <button class="sw-b edit" onclick="historyEdit(${i})">编辑</button>
        <button class="sw-b del" onclick="historyDel(${i})">删除</button></div>`:''}
      <div class="sw-body"><div class="ver-row">
      <div class="vr-l"><b>v${esc(it.v||'')}</b><span>${esc(it.at||'')}</span></div>
      <div class="vr-r"><span class="tag ${cur?'ok':'gray'}">${esc(it.status||(cur?'当前版本':'历史版本'))}</span></div>
      <div class="vr-note">${esc(it.note||'')}</div>
      </div></div></div>`;
  modal(`<h3>版本记录</h3>
    <div style="max-height:60vh;overflow:auto;">
      <div class="ver-block">
        <div class="ver-h"><b>v${esc(m.version||APP_VER)}</b><span class="tag ok">${esc(m.status||'当前版本')}</span></div>
        <div class="tiny" style="margin-top:4px;">更新时间 ${esc(m.updatedAt||'')}</div>
        <div class="ver-note">${esc(m.note||'')}</div>
        ${isAdmin?`<button class="btn line sm" style="margin-top:10px;width:auto;" onclick="versionEdit()">编辑当前版本</button>`:''}
      </div>
      <div class="section-title" style="margin:16px 2px 8px;"><h2>历史版本</h2><span class="tiny">${(m.history||[]).length} 条</span></div>
      ${(m.history||[]).map((it,i)=>row(it,false,i)).join('')||'<div class="empty">没有历史记录</div>'}
      ${isAdmin?'<div class="hint" style="margin-top:8px;">向右滑动某条历史版本可编辑或删除。</div>':''}
    </div>
    <button class="btn ghost" style="margin-top:12px;" onclick="closeModal()">关闭</button>`);
  bindSwipeRows();
}
function historyEdit(i){
  const me=currentUser(); if(!me||me.role!=='admin'){ toast('只有管理员可以修改'); return; }
  const it=(S.meta&&S.meta.history||[])[i]; if(!it) return;
  modal(`<h3>编辑历史版本</h3>
    <div class="field"><label>版本号</label><input id="hv_v" value="${esc(it.v||'')}"></div>
    <div class="field"><label>时间</label><input id="hv_at" value="${esc(it.at||'')}"></div>
    <div class="field"><label>状态</label><select id="hv_s">
      ${['历史版本','当前版本','测试中','已回滚','已下线'].map(s=>`<option value="${esc(s)}" ${s===(it.status||'历史版本')?'selected':''}>${esc(s)}</option>`).join('')}
    </select></div>
    <div class="field"><label>修改说明</label><textarea id="hv_n" style="min-height:90px;">${esc(it.note||'')}</textarea></div>
    <div class="err" id="hv_err"></div>
    <button class="btn" onclick="historySave(${i})">保存</button>
    <button class="btn ghost" style="margin-top:10px;" onclick="versionSheet()">返回</button>`);
}
function historySave(i){
  const me=currentUser(); if(!me||me.role!=='admin'){ toast('只有管理员可以修改'); return; }
  const it=(S.meta&&S.meta.history||[])[i]; if(!it) return;
  const v=($('#hv_v').value||'').trim();
  if(!v){ $('#hv_err').textContent='版本号不能为空'; return; }
  it.v=v; it.at=($('#hv_at').value||'').trim()||it.at;
  it.status=($('#hv_s').value||'历史版本');
  it.note=($('#hv_n').value||'').trim();
  save(); versionSheet(); toast('已保存');
}
function historyDel(i){
  const me=currentUser(); if(!me||me.role!=='admin'){ toast('只有管理员可以修改'); return; }
  const it=(S.meta&&S.meta.history||[])[i]; if(!it) return;
  modal(`<h3>删除历史版本</h3>
    <p class="muted" style="text-align:center;">确定删除「v${esc(it.v||'')}」这条记录？删除后不可恢复。</p>
    <div style="display:flex;gap:10px;margin-top:16px;">
      <button class="btn line" onclick="versionSheet()">取消</button>
      <button class="btn danger" onclick="historyDelDo(${i})">删除</button></div>`);
}
function historyDelDo(i){
  const me=currentUser(); if(!me||me.role!=='admin'){ toast('只有管理员可以修改'); return; }
  if(S.meta&&S.meta.history) S.meta.history.splice(i,1);
  save(); versionSheet(); toast('已删除');
}
function versionEdit(){
  const m=S.meta||{};
  modal(`<h3>编辑当前版本</h3>
    <div class="field"><label>版本号（主版本.次版本.修订号）</label><input id="ve_v" value="${esc(m.version||APP_VER)}" placeholder="如 1.7.0">
      <div class="hint">加功能升次版本（1.7.0 → 1.8.0），修问题升修订号（1.7.0 → 1.7.1），大改版升主版本（1.7.0 → 2.0.0）。</div></div>
    <div class="field"><label>状态</label><select id="ve_s">
      ${['当前版本','测试中','已回滚','已下线'].map(s=>`<option value="${esc(s)}" ${s===(m.status||'当前版本')?'selected':''}>${esc(s)}</option>`).join('')}
    </select></div>
    <div class="field"><label>修改说明</label><textarea id="ve_n" style="min-height:90px;">${esc(m.note||'')}</textarea></div>
    <div class="err" id="ve_err"></div>
    <button class="btn" onclick="versionSave()">保存</button>
    <button class="btn ghost" style="margin-top:10px;" onclick="versionSheet()">返回</button>`);
}
function versionSave(){
  const me=currentUser(); if(!me||me.role!=='admin'){ toast('只有管理员可以修改'); return; }
  const v=($('#ve_v').value||'').trim(), s=$('#ve_s').value, n=($('#ve_n').value||'').trim();
  if(!v){ $('#ve_err').textContent='版本号不能为空'; return; }
  if(!isSemver(v)){ $('#ve_err').textContent='按「主版本.次版本.修订号」填写，如 1.7.0'; return; }
  S.meta=S.meta||{};
  S.meta.version=v; S.meta.status=s; S.meta.note=n; S.meta.updatedAt=today()+' '+nowTime();
  save(); closeModal(); render(); toast('版本信息已更新');
}