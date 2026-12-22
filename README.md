# SEASONS IN THE COUNTRYSIDE
Briar Valley · 0.10.0

[在线试玩](https://y3889619-droid.github.io/countryside-seasons/)　[下载离线版](https://github.com/y3889619-droid/countryside-seasons/releases/latest)

在 Willowbank 经营农院、照顾牛羊，去 Hill Market 卖粮，随节气安排播种和秋收。地点名称均为虚构。中心区采用逐院绘制的近似布局，外围有按坡度和路网布置的房屋。建筑用途、门的位置和尺寸都有游戏化调整。

自家牛棚在正房旁，鸡鸭白天散养。路边三棚都有外围栏杆，West Fold 有五只羊，Cattle Yard 有六头牛，East Fold 有四只羊。按 J 到门外，按 E 开关栏门并在圈内给牲畜添草、加水。关门时会等出圈的牲畜返回。

从谷地往上走，浅灰水泥路通往村内，黄土便道绕进各院。按 M 点「坡脚看村」可从村前田地望向半坡院落。按 J 选择 Grain Yard 到谷场，一天可翻晒捆草一次。风大、雨雾、霜雪天气无法晾晒。谷场布置、单株树种、路面用料、院墙和坡地细节按游戏场景推定。

按 M 选择「山梁梯田」，可以看山梁上沿沟头回弯的台地。回到「俯瞰院落」观察西侧果园和村南条田。按 J 到 Grain Yard，正前方是金黄的麦草垛，两侧是直立和斜靠捆扎的玉米秆。田界、道路与房屋按局部地形做了调整，远处的地貌、物候和农活保留游戏化处理。

## 开始游戏

使用新版 Edge 或 Chrome。离线包解压后直接打开 Seasons-in-the-Countryside.html。保存进度需要浏览器允许本地存储。不同浏览器和网址的进度相互独立。

- 按 WASD 走动，按住 Shift 快走，拖动鼠标环顾。E 互动，F 选农活，H 进出正房。
- 点击上方的「一键传送」或按 J，点一个目的地直接抵达。默认人车同行，可取消勾选。按 M 打开地图，点「俯瞰院落」看村庄排布，点「农院与棚圈」看自家院子、羊群和草垛。滚轮缩放，右键拖动平移。
- 按 V 上下三轮车。W 前进，S 减速或倒车，A、D 转向，空格刹车。入夜自动亮灯。
- 点击天气图标或按 T 查看天气、节气和昼夜速度。默认现实 1 秒走过游戏 1 分钟，做农活还会消耗相应的工时。查看大地图、预览天气和切到后台时暂停自然走时。
- 每过午夜，天气、作物和家畜结算一次。点「昼夜和四季」可预览天气，退出后仍回到原来的时间。按 C 切镜头，G 可单独观景。

## 本地构建

使用 Node.js 22.13 或更新版本。在项目根目录执行以下命令。保留 docs/farm-*.bin 和 vendor 中的依赖，构建会生成离线单页和 docs 网站。

```sh
node src/build.cjs
node --test src/farm-test.cjs src/water-test.cjs src/climate-test.cjs src/fauna-test.cjs
```

[资源说明](src/about.txt) · [Three.js 许可](vendor/three/LICENSE)

