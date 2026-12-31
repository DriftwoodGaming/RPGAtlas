/* RPGAtlas - editor/i18n-studio.js
   Atlas Studio's labels in every editor language: one row per English label,
   one column per language. js/editor/i18n.js merges these into its
   dictionaries. Same scope rule as there: labels, titles, buttons and status
   lines only; longer tips fall back to English. */
"use strict";

const COLUMNS = ["es", "fr", "de", "ja", "zh-tw", "zh-cn", "pt", "ko", "it", "ru"];
const ROWS = `
Edit Map|Editar mapa|Modifier la carte|Karte bearbeiten|マップを編集|編輯地圖|编辑地图|Editar mapa|맵 편집|Modifica mappa|Изменить карту
Tasks|Tareas|Tâches|Aufgaben|作業|工作|任务|Tarefas|작업|Attività|Задачи
Ground|Suelo|Sol|Boden|地面|地面|地面|Chão|지면|Suolo|Земля
Build|Construir|Construire|Bauen|建築|建造|建造|Construir|건축|Costruisci|Строить
Light|Luz|Lumière|Licht|明かり|光線|光照|Luz|조명|Luce|Свет
Database|Base de datos|Base de données|Datenbank|データベース|資料庫|数据库|Banco de dados|데이터베이스|Database|База данных
Import|Importar|Importer|Importieren|取り込み|匯入|导入|Importar|가져오기|Importa|Импорт
Resources|Recursos|Ressources|Ressourcen|リソース|資源|资源|Recursos|리소스|Risorse|Ресурсы
Plugins|Plugins|Plugins|Plugins|プラグイン|外掛|插件|Plugins|플러그인|Plugin|Плагины
Theme|Tema|Thème|Farbschema|テーマ|佈景主題|主题|Tema|테마|Tema|Тема
Theme…|Tema…|Thème…|Farbschema…|テーマ…|佈景主題…|主题…|Tema…|테마…|Tema…|Тема…
My Theme|Mi tema|Mon thème|Mein Farbschema|マイテーマ|我的主題|我的主题|Meu tema|내 테마|Il mio tema|Моя тема
Background|Fondo|Fond|Hintergrund|背景|背景|背景|Fundo|배경|Sfondo|Фон
Text|Texto|Texte|Text|文字|文字|文字|Texto|글자|Testo|Текст
Buttons|Botones|Boutons|Knöpfe|ボタン|按鈕|按钮|Botões|버튼|Pulsanti|Кнопки
Highlights|Resaltados|Accents|Hervorhebungen|強調|重點色|强调色|Destaques|강조|Evidenziazioni|Выделение
Check for Updates…|Buscar actualizaciones…|Rechercher des mises à jour…|Nach Updates suchen…|アップデートを確認…|檢查更新…|检查更新…|Procurar atualizações…|업데이트 확인…|Cerca aggiornamenti…|Проверить обновления…
Updates|Actualizaciones|Mises à jour|Updates|アップデート|更新|更新|Atualizações|업데이트|Aggiornamenti|Обновления
Update available|Actualización disponible|Mise à jour disponible|Update verfügbar|アップデートがあります|有可用的更新|有可用更新|Atualização disponível|업데이트가 있습니다|Aggiornamento disponibile|Доступно обновление
Update Now|Actualizar ahora|Mettre à jour|Jetzt aktualisieren|今すぐ更新|立即更新|立即更新|Atualizar agora|지금 업데이트|Aggiorna ora|Обновить сейчас
Keep This Version|Mantener esta versión|Garder cette version|Diese Version behalten|このバージョンを使い続ける|保留目前版本|保留当前版本|Manter esta versão|현재 버전 유지|Mantieni questa versione|Оставить эту версию
Automatically check for updates|Buscar actualizaciones automáticamente|Rechercher automatiquement les mises à jour|Automatisch nach Updates suchen|自動でアップデートを確認する|自動檢查更新|自动检查更新|Procurar atualizações automaticamente|자동으로 업데이트 확인|Cerca aggiornamenti automaticamente|Автоматически проверять обновления
Download Page|Página de descarga|Page de téléchargement|Download-Seite|ダウンロードページ|下載頁面|下载页面|Página de download|다운로드 페이지|Pagina di download|Страница загрузки
Try Again|Reintentar|Réessayer|Erneut versuchen|もう一度試す|再試一次|重试|Tentar de novo|다시 시도|Riprova|Повторить
Stop|Detener|Arrêter|Anhalten|中止|停止|停止|Parar|중지|Interrompi|Остановить
Live|En vivo|En direct|Live|ライブ|即時|实时|Ao vivo|실시간|Dal vivo|Вживую
Play|Jugar|Jouer|Spielen|プレイ|遊玩|游玩|Jogar|플레이|Gioca|Играть
Library|Biblioteca|Bibliothèque|Bibliothek|ライブラリ|素材庫|素材库|Biblioteca|라이브러리|Libreria|Библиотека
Outline|Lista del mapa|Plan de la carte|Übersicht|一覧|大綱|大纲|Lista do mapa|개요|Elenco mappa|Список карты
Settings|Ajustes|Réglages|Einstellungen|設定|設定|设置|Ajustes|설정|Impostazioni|Настройки
Blocks|Bloques|Blocs|Blöcke|ブロック|方塊|方块|Blocos|블록|Blocchi|Блоки
Props|Objetos|Décors|Requisiten|小物|擺設|摆设|Adereços|소품|Oggetti|Предметы
Mine|Míos|À moi|Meine|マイ素材|我的|我的|Meus|내 것|Miei|Мои
All|Todo|Tout|Alle|すべて|全部|全部|Tudo|전체|Tutto|Все
Search…|Buscar…|Rechercher…|Suchen…|検索…|搜尋…|搜索…|Pesquisar…|검색…|Cerca…|Поиск…
Find on this map…|Buscar en este mapa…|Chercher sur cette carte…|Auf dieser Karte suchen…|このマップ内を検索…|在此地圖中尋找…|在此地图中查找…|Procurar neste mapa…|이 맵에서 찾기…|Cerca in questa mappa…|Найти на карте…
Select Pieces|Seleccionar piezas|Sélectionner des pièces|Teile auswählen|パーツを選択|選取組件|选择组件|Selecionar peças|조각 선택|Seleziona pezzi|Выбрать детали
Place Pieces|Colocar piezas|Placer des pièces|Teile platzieren|パーツを配置|放置組件|放置组件|Colocar peças|조각 놓기|Posiziona pezzi|Ставить детали
Paint Pieces|Pintar piezas|Peindre les pièces|Teile bemalen|パーツを塗る|繪製組件|绘制组件|Pintar peças|조각 칠하기|Dipingi pezzi|Красить детали
Erase Pieces|Borrar piezas|Effacer des pièces|Teile löschen|パーツを消す|清除組件|擦除组件|Apagar peças|조각 지우기|Cancella pezzi|Стереть детали
Add a Lamp|Añadir una lámpara|Ajouter une lampe|Lampe hinzufügen|ランプを追加|新增燈光|添加灯光|Adicionar uma luz|등불 추가|Aggiungi una lampada|Добавить лампу
Turn Piece|Girar pieza|Tourner la pièce|Teil drehen|パーツを回す|旋轉組件|旋转组件|Girar peça|조각 돌리기|Ruota pezzo|Повернуть деталь
Raise Piece|Subir pieza|Monter la pièce|Teil anheben|パーツを上げる|升高組件|升高组件|Subir peça|조각 올리기|Alza pezzo|Поднять деталь
Lower Piece|Bajar pieza|Descendre la pièce|Teil absenken|パーツを下げる|降低組件|降低组件|Descer peça|조각 내리기|Abbassa pezzo|Опустить деталь
Duplicate Piece|Duplicar pieza|Dupliquer la pièce|Teil verdoppeln|パーツを複製|複製組件|复制组件|Duplicar peça|조각 복제|Duplica pezzo|Дублировать деталь
Delete Piece|Eliminar pieza|Supprimer la pièce|Teil entfernen|パーツを削除|刪除組件|删除组件|Excluir peça|조각 삭제|Elimina pezzo|Удалить деталь
Group Pieces|Agrupar piezas|Grouper les pièces|Teile gruppieren|パーツをまとめる|組合組件|组合组件|Agrupar peças|조각 묶기|Raggruppa pezzi|Сгруппировать детали
Ungroup Pieces|Desagrupar piezas|Dissocier les pièces|Gruppe auflösen|まとまりを解く|取消組合|取消组合|Desagrupar peças|묶음 풀기|Separa pezzi|Разгруппировать детали
Save to My Pieces…|Guardar en mis piezas…|Enregistrer dans mes pièces…|In meinen Teilen speichern…|マイ素材に保存…|儲存到我的組件…|保存到我的组件…|Salvar nas minhas peças…|내 조각에 저장…|Salva nei miei pezzi…|Сохранить в мои детали…
Put Piece Away|Guardar la pieza en mano|Ranger la pièce|Teil weglegen|パーツをしまう|收起組件|收起组件|Guardar a peça|조각 치우기|Metti via il pezzo|Убрать деталь
Hills from a Picture…|Colinas desde una imagen…|Collines depuis une image…|Hügel aus einem Bild…|画像から丘を作る…|從圖片產生山丘…|从图片生成山丘…|Colinas a partir de uma imagem…|그림으로 언덕 만들기…|Colline da un'immagine…|Холмы из картинки…
Delete Event|Eliminar evento|Supprimer l'événement|Ereignis löschen|イベントを削除|刪除事件|删除事件|Excluir evento|이벤트 삭제|Elimina evento|Удалить событие
Flat View|Vista plana|Vue à plat|Flache Ansicht|平面表示|平面檢視|平面视图|Vista plana|평면 보기|Vista piatta|Плоский вид
3D View|Vista 3D|Vue 3D|3D-Ansicht|3D表示|3D 檢視|3D 视图|Vista 3D|3D 보기|Vista 3D|3D-вид
Tile Grid|Cuadrícula|Grille|Kachelraster|タイルの枠線|圖塊格線|图块网格|Grade de blocos|타일 격자|Griglia|Сетка тайлов
Library Panel|Panel Biblioteca|Panneau Bibliothèque|Bibliothek-Fenster|ライブラリパネル|素材庫面板|素材库面板|Painel Biblioteca|라이브러리 패널|Pannello Libreria|Панель «Библиотека»
Outline Panel|Panel Lista del mapa|Panneau Plan de la carte|Übersicht-Fenster|一覧パネル|大綱面板|大纲面板|Painel Lista do mapa|개요 패널|Pannello Elenco mappa|Панель «Список карты»
Settings Panel|Panel Ajustes|Panneau Réglages|Einstellungen-Fenster|設定パネル|設定面板|设置面板|Painel Ajustes|설정 패널|Pannello Impostazioni|Панель «Настройки»
Live Playtest|Prueba en vivo|Test en direct|Live-Testspiel|ライブテストプレイ|即時試玩|实时试玩|Teste ao vivo|실시간 테스트|Prova dal vivo|Живая проверка игры
Classic Editor Layout|Diseño clásico del editor|Disposition classique|Klassische Ansicht|クラシック画面|經典編輯器版面|经典编辑器布局|Layout clássico do editor|클래식 편집기 화면|Layout classico|Классический вид редактора
Lamp|Lámpara|Lampe|Lampe|ランプ|燈|灯|Luz|등불|Lampada|Лампа
Block|Bloque|Bloc|Block|ブロック|方塊|方块|Bloco|블록|Blocco|Блок
Slope|Rampa|Pente|Schräge|坂|斜坡|斜坡|Rampa|비탈|Pendio|Склон
Stairs|Escaleras|Escalier|Treppe|階段|樓梯|楼梯|Escadas|계단|Scale|Лестница
Roof|Tejado|Toit|Dach|屋根|屋頂|屋顶|Telhado|지붕|Tetto|Крыша
Pillar|Pilar|Pilier|Säule|柱|柱子|柱子|Pilar|기둥|Pilastro|Колонна
Fence|Valla|Clôture|Zaun|柵|柵欄|栅栏|Cerca|울타리|Recinto|Забор
Ladder|Escalera de mano|Échelle|Leiter|はしご|梯子|梯子|Escada de mão|사다리|Scala a pioli|Стремянка
Prop|Objeto|Décor|Requisit|小物|擺設|摆设|Adereço|소품|Oggetto|Предмет
Pieces|Piezas|Pièces|Teile|パーツ|組件|组件|Peças|조각|Pezzi|Детали
Map lamps|Lámparas del mapa|Lampes de la carte|Kartenlampen|マップのランプ|地圖燈光|地图灯光|Luzes do mapa|맵 등불|Lampade della mappa|Лампы карты
{count} pieces|{count} piezas|{count} pièces|{count} Teile|{count}個のパーツ|{count} 個組件|{count} 个组件|{count} peças|조각 {count}개|{count} pezzi|Деталей: {count}
in a group|en un grupo|dans un groupe|in einer Gruppe|グループ内|屬於群組|属于组|em um grupo|묶음 안|in un gruppo|в группе
Duplicate|Duplicar|Dupliquer|Verdoppeln|複製|複製|复制|Duplicar|복제|Duplica|Дублировать
Turn|Girar|Tourner|Drehen|回す|旋轉|旋转|Girar|돌리기|Ruota|Повернуть
Raise|Subir|Monter|Anheben|上げる|升高|升高|Subir|올리기|Alza|Выше
Lower|Bajar|Descendre|Absenken|下げる|降低|降低|Descer|내리기|Abbassa|Ниже
Put away|Guardar|Ranger|Weglegen|しまう|收起|收起|Guardar|치우기|Metti via|Убрать
Width|Ancho|Largeur|Breite|幅|寬度|宽度|Largura|너비|Larghezza|Ширина
Depth|Fondo|Profondeur|Tiefe|奥行き|深度|深度|Profundidade|깊이|Profondità|Глубина
Height|Altura|Hauteur|Höhe|高さ|高度|高度|Altura|높이|Altezza|Высота
Across|A lo ancho|En travers|Quer|横位置|橫向位置|横向位置|Na horizontal|가로 위치|In orizzontale|По горизонтали
Lifted|Elevación|Élévation|Angehoben|持ち上げ|離地高度|离地高度|Elevação|띄움|Sollevamento|Подъём
Pictures|Imágenes|Images|Bilder|画像|圖案|图案|Imagens|그림|Immagini|Картинки
Change the picture|Cambiar la imagen|Changer l'image|Bild ändern|画像を変える|更換圖案|更换图案|Trocar a imagem|그림 바꾸기|Cambia l'immagine|Сменить картинку
Choose a Picture|Elegir una imagen|Choisir une image|Bild wählen|画像を選ぶ|選擇圖案|选择图案|Escolher uma imagem|그림 고르기|Scegli un'immagine|Выбрать картинку
One big picture|Una sola imagen grande|Une seule grande image|Ein großes Bild|1枚の大きな画像|一張大圖|一张大图|Uma imagem grande|큰 그림 하나|Un'unica immagine|Одна большая картинка
Clear painted squares|Quitar cuadros pintados|Effacer les cases peintes|Bemalte Felder leeren|塗ったマスを消す|清除已繪製的格子|清除已绘制的格子|Limpar quadrados pintados|칠한 칸 지우기|Cancella i riquadri dipinti|Очистить закрашенные клетки
Lamplight|Luz de la lámpara|Lumière de la lampe|Lampenlicht|ランプの光|燈光|灯光|Luz da lâmpada|등불 빛|Luce della lampada|Свет лампы
Color|Color|Couleur|Farbe|色|顏色|颜色|Cor|색|Colore|Цвет
Reach|Alcance|Portée|Reichweite|届く範囲|範圍|范围|Alcance|범위|Raggio|Радиус
Day and night|Día y noche|Jour et nuit|Tag und Nacht|昼と夜|日與夜|昼与夜|Dia e noite|낮과 밤|Giorno e notte|День и ночь
Shown|Se muestra|Affichage|Sichtbar|表示|顯示|显示|Aparece|표시|Visibile|Показывать
Always|Siempre|Toujours|Immer|いつも|總是|总是|Sempre|항상|Sempre|Всегда
Only by day|Solo de día|Le jour seulement|Nur tagsüber|昼だけ|僅白天|仅白天|Só de dia|낮에만|Solo di giorno|Только днём
Only at night|Solo de noche|La nuit seulement|Nur nachts|夜だけ|僅夜晚|仅夜晚|Só de noite|밤에만|Solo di notte|Только ночью
Glows in the dark|Brilla en la oscuridad|Brille dans le noir|Leuchtet im Dunkeln|暗いところで光る|在黑暗中發光|在黑暗中发光|Brilha no escuro|어둠 속에서 빛남|Brilla al buio|Светится в темноте
Walking|Caminar|Déplacement|Begehen|歩行|行走|行走|Andar|걷기|Camminare|Ходьба
Heroes|Héroes|Héros|Helden|主人公|角色|角色|Heróis|주인공|Eroi|Герои
Automatic|Automático|Automatique|Automatisch|自動|自動|自动|Automático|자동|Automatico|Автоматически
Walk on top|Caminan por encima|Marchent dessus|Laufen darüber|上を歩ける|可在上面行走|可在上面行走|Andam por cima|위로 걷기|Camminano sopra|Ходят сверху
Are blocked|No pueden pasar|Sont bloqués|Werden blockiert|通れない|無法通過|无法通过|São bloqueados|막힘|Sono bloccati|Не проходят
Walk through|La atraviesan|Passent à travers|Laufen hindurch|通り抜ける|可穿過|可穿过|Atravessam|통과함|Ci passano attraverso|Проходят насквозь
Moods|Ambientes|Ambiances|Stimmungen|ムード|氛圍|氛围|Climas|분위기|Atmosfere|Настроения
Sunny Morning|Mañana soleada|Matin ensoleillé|Sonniger Morgen|晴れた朝|晴朗早晨|晴朗早晨|Manhã ensolarada|화창한 아침|Mattina di sole|Солнечное утро
Bright Day|Día luminoso|Plein jour|Heller Tag|明るい昼|明亮白天|明亮白天|Dia claro|밝은 낮|Giorno luminoso|Ясный день
Golden Sunset|Atardecer dorado|Coucher de soleil doré|Goldener Abend|金色の夕焼け|金色夕陽|金色夕阳|Pôr do sol dourado|황금빛 노을|Tramonto dorato|Золотой закат
Moonlit Night|Noche de luna|Nuit de lune|Mondnacht|月夜|月光之夜|月光之夜|Noite de luar|달밤|Notte di luna|Лунная ночь
Foggy Forest|Bosque con niebla|Forêt brumeuse|Nebelwald|霧の森|迷霧森林|迷雾森林|Floresta com névoa|안개 낀 숲|Foresta nebbiosa|Туманный лес
Rainy Day|Día lluvioso|Jour de pluie|Regentag|雨の日|下雨天|下雨天|Dia chuvoso|비 오는 날|Giorno di pioggia|Дождливый день
Snowy Quiet|Calma nevada|Calme neigeux|Stiller Schnee|静かな雪|寧靜雪景|宁静雪景|Neve tranquila|고요한 눈|Quiete innevata|Снежная тишина
Deep Cave|Cueva profunda|Grotte profonde|Tiefe Höhle|深い洞窟|幽深洞穴|幽深洞穴|Caverna profunda|깊은 동굴|Grotta profonda|Глубокая пещера
Spooky Hollow|Valle tenebroso|Vallon hanté|Gruseltal|不気味な谷|陰森谷地|阴森谷地|Vale assombrado|으스스한 골짜기|Valle spettrale|Жуткая лощина
Dreamland|País de los sueños|Pays des rêves|Traumland|夢の国|夢境|梦境|Terra dos sonhos|꿈나라|Terra dei sogni|Страна снов
Old Storybook|Cuento antiguo|Vieux livre de contes|Altes Märchenbuch|古い絵本|古老故事書|古老故事书|Livro de contos antigo|오래된 동화책|Vecchio libro di fiabe|Старая сказка
Cosy Indoors|Interior acogedor|Intérieur douillet|Gemütlich drinnen|居心地のよい室内|溫馨室內|温馨室内|Interior aconchegante|아늑한 실내|Interno accogliente|Уютный дом
Add a lamp|Añadir una lámpara|Ajouter une lampe|Lampe hinzufügen|ランプを追加|新增燈光|添加灯光|Adicionar uma luz|등불 추가|Aggiungi una lampada|Добавить лампу
Back to moods and light|Volver a ambientes y luz|Retour aux ambiances|Zurück zu Stimmungen und Licht|ムードと明かりに戻る|返回氛圍與光線|返回氛围与光照|Voltar aos climas e à luz|분위기와 조명으로|Torna ad atmosfere e luce|К настроениям и свету
Time of day|Hora del día|Heure du jour|Tageszeit|時刻|時刻|时刻|Hora do dia|시간대|Ora del giorno|Время суток
Look at|Ver a las|Voir à|Ansehen um|見る時刻|預覽時刻|预览时刻|Ver às|볼 시각|Guarda alle|Посмотреть в
In the game|En el juego|Dans le jeu|Im Spiel|ゲーム内|遊戲中|游戏中|No jogo|게임에서|Nel gioco|В игре
Keep the clock running|Dejar correr el reloj|Laisser l'heure avancer|Uhr weiterlaufen lassen|時計を進めたまま|時鐘繼續走|时钟继续走|Manter o relógio andando|시계를 계속 흐르게|Lascia scorrere l'orologio|Часы идут дальше
Sunlight follows the clock|La luz sigue al reloj|La lumière suit l'heure|Sonnenlicht folgt der Uhr|日差しが時刻に合わせて変わる|陽光隨時間變化|阳光随时间变化|A luz do sol segue o relógio|햇빛이 시계를 따름|La luce segue l'orologio|Свет солнца по часам
Brightness|Brillo|Luminosité|Helligkeit|明るさ|亮度|亮度|Brilho|밝기|Luminosità|Яркость
Sun shadows|Sombras del sol|Ombres du soleil|Sonnenschatten|日差しの影|陽光陰影|阳光阴影|Sombras do sol|햇빛 그림자|Ombre del sole|Тени от солнца
Sun direction|Dirección del sol|Direction du soleil|Sonnenrichtung|太陽の向き|太陽方向|太阳方向|Direção do sol|해의 방향|Direzione del sole|Направление солнца
Sun height|Altura del sol|Hauteur du soleil|Sonnenhöhe|太陽の高さ|太陽高度|太阳高度|Altura do sol|해의 높이|Altezza del sole|Высота солнца
Glow|Resplandor|Halo|Leuchten|輝き|光暈|光晕|Brilho difuso|번짐 빛|Bagliore|Сияние
Air|Aire|Air|Luft|空気|空氣|空气|Ar|공기|Aria|Воздух
Fog|Niebla|Brouillard|Nebel|霧|霧|雾|Névoa|안개|Nebbia|Туман
Fog color|Color de la niebla|Couleur du brouillard|Nebelfarbe|霧の色|霧的顏色|雾的颜色|Cor da névoa|안개 색|Colore della nebbia|Цвет тумана
Fog thickness|Densidad de la niebla|Épaisseur du brouillard|Nebeldichte|霧の濃さ|霧的濃度|雾的浓度|Densidade da névoa|안개 짙기|Densità della nebbia|Густота тумана
Color filter|Filtro de color|Filtre de couleur|Farbfilter|色フィルター|色彩濾鏡|色彩滤镜|Filtro de cor|색 필터|Filtro colore|Цветовой фильтр
Dark corners|Esquinas oscuras|Coins sombres|Dunkle Ecken|四隅を暗く|暗角|暗角|Cantos escuros|어두운 모서리|Angoli scuri|Тёмные углы
Camera in the game|Cámara en el juego|Caméra dans le jeu|Kamera im Spiel|ゲーム内のカメラ|遊戲中的鏡頭|游戏中的镜头|Câmera no jogo|게임 카메라|Telecamera nel gioco|Камера в игре
Tilt|Inclinación|Inclinaison|Neigung|傾き|傾斜|倾斜|Inclinação|기울기|Inclinazione|Наклон
Tilt the view|Inclinar la vista|Incliner la vue|Ansicht neigen|視点を傾ける|傾斜視角|倾斜视角|Inclinar a vista|시점 기울이기|Inclina la vista|Наклонить вид
Past the edge of the map|Más allá del borde del mapa|Au-delà du bord de la carte|Jenseits des Kartenrands|マップの端の外側|地圖邊緣之外|地图边缘之外|Além da borda do mapa|맵 가장자리 바깥|Oltre il bordo della mappa|За краем карты
Show the sky|Mostrar el cielo|Montrer le ciel|Himmel zeigen|空を見せる|顯示天空|显示天空|Mostrar o céu|하늘 보이기|Mostra il cielo|Показывать небо
Plain black|Negro liso|Noir uni|Einfach schwarz|真っ黒|純黑|纯黑|Preto liso|검은색|Nero uniforme|Просто чёрный
Never show it|No mostrarlo nunca|Ne jamais le montrer|Nie zeigen|見せない|永不顯示|永不显示|Nunca mostrar|보이지 않기|Non mostrarlo mai|Никогда не показывать
Blur far away|Difuminar lo lejano|Flou au loin|Ferne unscharf|遠くをぼかす|遠處模糊|远处模糊|Desfocar ao longe|먼 곳 흐리게|Sfoca in lontananza|Размытие вдали
More effects|Más efectos|Plus d'effets|Mehr Effekte|その他の効果|更多效果|更多效果|Mais efeitos|효과 더 보기|Altri effetti|Ещё эффекты
Turn 3D off for this map|Desactivar el 3D en este mapa|Désactiver la 3D pour cette carte|3D für diese Karte ausschalten|このマップの3Dを切る|關閉此地圖的 3D|关闭此地图的 3D|Desligar o 3D neste mapa|이 맵의 3D 끄기|Disattiva il 3D per questa mappa|Выключить 3D для этой карты
Play it in 3D|Jugarlo en 3D|Y jouer en 3D|In 3D spielen|3Dでプレイ|以 3D 遊玩|以 3D 游玩|Jogar em 3D|3D로 플레이|Giocaci in 3D|Играть в 3D
Work light|Luz de trabajo|Lumière de travail|Arbeitslicht|作業ライト|工作燈|工作灯|Luz de trabalho|작업등|Luce da lavoro|Рабочий свет
Rain|Lluvia|Pluie|Regen|雨|雨|雨|Chuva|비|Pioggia|Дождь
Snow|Nieve|Neige|Schnee|雪|雪|雪|Neve|눈|Neve|Снег
Floating motes|Motas flotantes|Particules flottantes|Schwebende Teilchen|漂う光の粒|漂浮微粒|漂浮微粒|Partículas flutuantes|떠다니는 입자|Pulviscolo|Парящие искры
Warm|Cálido|Chaud|Warm|暖色|暖色|暖色|Quente|따뜻하게|Caldo|Тёплый
Cool|Frío|Froid|Kühl|寒色|冷色|冷色|Frio|차갑게|Freddo|Холодный
Night|Noche|Nuit|Nacht|夜|夜晚|夜晚|Noite|밤|Notte|Ночь
Sepia|Sepia|Sépia|Sepia|セピア|懷舊|怀旧|Sépia|세피아|Seppia|Сепия
Noir|Blanco y negro|Noir et blanc|Schwarz-Weiß|白黒|黑白|黑白|Preto e branco|흑백|Bianco e nero|Чёрно-белый
Event|Evento|Événement|Ereignis|イベント|事件|事件|Evento|이벤트|Evento|Событие
Edit Event…|Editar evento…|Modifier l'événement…|Ereignis bearbeiten…|イベントを編集…|編輯事件…|编辑事件…|Editar evento…|이벤트 편집…|Modifica evento…|Изменить событие…
Ready-made events|Eventos listos|Événements prêts à l'emploi|Fertige Ereignisse|用意されたイベント|現成事件|现成事件|Eventos prontos|준비된 이벤트|Eventi pronti|Готовые события
Start|Inicio|Départ|Start|開始位置|起點|起点|Início|시작|Inizio|Старт
Cliffs stop heroes|Los barrancos detienen a los héroes|Les falaises arrêtent les héros|Klippen halten Helden auf|崖で主人公が止まる|懸崖會擋住角色|悬崖会挡住角色|Penhascos param os heróis|절벽이 주인공을 막음|I dirupi fermano gli eroi|Обрывы останавливают героев
Make cliffs stop heroes|Hacer que los barrancos detengan|Les falaises bloquent les héros|Klippen sperren|崖を通れなくする|讓懸崖擋住角色|让悬崖挡住角色|Fazer penhascos pararem heróis|절벽이 막게 하기|Fai bloccare i dirupi|Сделать обрывы непроходимыми
Painting with|Pintando con|Peinture avec|Malen mit|塗るタイル|目前圖塊|当前图块|Pintando com|칠하는 타일|Dipingi con|Рисуем тайлом
Nothing (clears the layer)|Nada (borra la capa)|Rien (efface le calque)|Nichts (leert die Ebene)|なし（レイヤーを消す）|無（清除圖層）|无（清除图层）|Nada (limpa a camada)|없음(레이어 지움)|Niente (svuota il livello)|Ничего (очищает слой)
Autotile|Automosaico|Autotile|Autotile|オートタイル|自動圖塊|自动图块|Autotile|오토타일|Autotile|Автотайл
Scatter at random|Esparcir al azar|Répartir au hasard|Zufällig verstreuen|ランダムにばらまく|隨機散布|随机散布|Espalhar ao acaso|무작위로 뿌리기|Spargi a caso|Разбросать случайно
Chance|Probabilidad|Chance|Chance|確率|機率|概率|Chance|확률|Probabilità|Вероятность
Put the stamp away|Guardar el sello|Ranger le tampon|Stempel weglegen|スタンプをしまう|收起圖章|收起图章|Guardar o carimbo|도장 치우기|Metti via il timbro|Убрать штамп
Helpers|Ayudantes|Assistants|Helfer|お助け機能|輔助工具|辅助工具|Ajudantes|도우미|Aiuti|Помощники
Regions|Regiones|Régions|Regionen|リージョン|區域|区域|Regiões|구역|Regioni|Регионы
Number to paint|Número a pintar|Numéro à peindre|Zu malende Zahl|塗る番号|要繪製的編號|要绘制的编号|Número a pintar|칠할 번호|Numero da dipingere|Номер для рисования
This map|Este mapa|Cette carte|Diese Karte|このマップ|此地圖|此地图|Este mapa|이 맵|Questa mappa|Эта карта
Paint pieces|Pintar piezas|Peindre les pièces|Teile bemalen|パーツを塗る|繪製組件|绘制组件|Pintar peças|조각 칠하기|Dipingi pezzi|Красить детали
Paint|Pintar|Peindre|Malen|塗る|繪製|绘制|Pintar|칠하기|Dipingi|Красить
Picture…|Imagen…|Image…|Bild…|画像…|圖案…|图案…|Imagem…|그림…|Immagine…|Картинка…
One square|Un cuadro|Une case|Ein Feld|1マス|一格|一格|Um quadrado|한 칸|Un riquadro|Одна клетка
Whole side|Lado entero|Côté entier|Ganze Seite|1面すべて|整面|整面|Lado inteiro|한 면 전체|Lato intero|Вся сторона
All over|Por todas partes|Partout|Überall|全体|全部表面|全部表面|Por toda parte|전체|Dappertutto|Целиком
Ground height|Altura del suelo|Hauteur du sol|Bodenhöhe|地面の高さ|地面高度|地面高度|Altura do chão|지면 높이|Altezza del suolo|Высота земли
Steps|Escalones|Marches|Stufen|段差|階梯高度|阶梯高度|Degraus|단 높이|Gradini|Ступени
Gentle (half steps)|Suaves (medios pasos)|Doux (demi-marches)|Sanft (halbe Stufen)|なだらか（半段）|平緩（半格）|平缓（半格）|Suave (meio degrau)|완만하게(반 칸)|Dolci (mezzi gradini)|Плавные (по полшага)
Blocky (full steps)|Cuadradas (pasos enteros)|Carré (marches entières)|Eckig (ganze Stufen)|角ばった（1段）|方塊狀（整格）|方块状（整格）|Em blocos (degrau inteiro)|각지게(한 칸)|A blocchi (gradini interi)|Блочные (по целому шагу)
Dark is high|Lo oscuro es alto|Le sombre est haut|Dunkel ist hoch|暗いほど高い|暗處為高|暗处为高|Escuro é alto|어두울수록 높게|Lo scuro è alto|Тёмное выше
Make Hills|Crear colinas|Créer les collines|Hügel erstellen|丘を作る|產生山丘|生成山丘|Criar colinas|언덕 만들기|Crea colline|Создать холмы
Slopes & Stairs|Rampas y escaleras|Pentes et escaliers|Schrägen & Treppen|坂と階段|斜坡與樓梯|斜坡与楼梯|Rampas e escadas|비탈과 계단|Pendii e scale|Склоны и лестницы
Roofs|Tejados|Toits|Dächer|屋根|屋頂|屋顶|Telhados|지붕|Tetti|Крыши
Fences & Pillars|Vallas y pilares|Clôtures et piliers|Zäune & Säulen|柵と柱|柵欄與柱子|栅栏与柱子|Cercas e pilares|울타리와 기둥|Recinti e pilastri|Заборы и колонны
Buildings|Edificios|Bâtiments|Gebäude|建物|建築|建筑|Construções|건물|Edifici|Здания
Scenes|Escenas|Scènes|Szenen|シーン|場景|场景|Cenas|장면|Scene|Сцены
Trees|Árboles|Arbres|Bäume|木|樹木|树木|Árvores|나무|Alberi|Деревья
Plants|Plantas|Plantes|Pflanzen|植物|植物|植物|Plantas|식물|Piante|Растения
Rocks|Rocas|Rochers|Felsen|岩|岩石|岩石|Rochas|바위|Rocce|Камни
Home|Hogar|Maison|Zuhause|家|居家|居家|Casa|집|Casa|Дом
Town|Pueblo|Village|Stadt|町|城鎮|城镇|Cidade|마을|Città|Город
Farm|Granja|Ferme|Bauernhof|農場|農場|农场|Fazenda|농장|Fattoria|Ферма
Dungeon|Mazmorra|Donjon|Verlies|ダンジョン|地下城|地下城|Masmorra|던전|Sotterraneo|Подземелье
Magic|Magia|Magie|Magie|魔法|魔法|魔法|Magia|마법|Magia|Магия
Seaside|Costa|Bord de mer|Küste|海辺|海邊|海边|Beira-mar|바닷가|Mare|Море
Modern|Moderno|Moderne|Modern|現代|現代|现代|Moderno|현대|Moderno|Современность
Lamps|Lámparas|Lampes|Lampen|ランプ|燈光|灯光|Luzes|등불|Lampade|Лампы
Build — pick something in the Library, then click or drag on the map|Construir — elige algo en la Biblioteca y haz clic o arrastra en el mapa|Construire — choisissez dans la Bibliothèque, puis cliquez ou glissez sur la carte|Bauen — in der Bibliothek etwas wählen, dann auf die Karte klicken oder ziehen|建築 — ライブラリで選んで、マップをクリックまたはドラッグ|建造 — 從素材庫選擇，然後在地圖上點擊或拖曳|建造 — 从素材库选择，然后在地图上点击或拖动|Construir — escolha algo na Biblioteca e clique ou arraste no mapa|건축 — 라이브러리에서 고른 뒤 맵을 클릭하거나 끌기|Costruisci — scegli dalla Libreria, poi clicca o trascina sulla mappa|Строить — выберите в Библиотеке, затем щёлкните или протяните по карте
Light — choose a mood, or add lamps to the map|Luz — elige un ambiente o añade lámparas al mapa|Lumière — choisissez une ambiance ou ajoutez des lampes|Licht — eine Stimmung wählen oder Lampen hinzufügen|明かり — ムードを選ぶか、ランプを置く|光線 — 選擇氛圍，或在地圖上新增燈光|光照 — 选择氛围，或在地图上添加灯光|Luz — escolha um clima ou adicione luzes ao mapa|조명 — 분위기를 고르거나 등불 추가|Luce — scegli un'atmosfera o aggiungi lampade|Свет — выберите настроение или добавьте лампы
Zones — drag on the map to draw an area|Zonas — arrastra en el mapa para dibujar un área|Zones — glissez sur la carte pour dessiner une zone|Zonen — auf der Karte ziehen, um einen Bereich zu zeichnen|ゾーン — マップをドラッグして範囲を描く|區域 — 在地圖上拖曳以繪製範圍|区域 — 在地图上拖动以绘制范围|Zonas — arraste no mapa para desenhar uma área|구역 — 맵을 끌어 영역 그리기|Zone — trascina sulla mappa per disegnare un'area|Зоны — протяните по карте, чтобы нарисовать область
Piece Properties…|Propiedades de la pieza…|Propriétés de la pièce…|Eigenschaften des Teils…|パーツのプロパティ…|組件屬性…|组件属性…|Propriedades da peça…|조각 속성…|Proprietà del pezzo…|Свойства детали…
Show Piece in Outline|Mostrar la pieza en la lista|Montrer la pièce dans le plan|Teil in der Übersicht zeigen|パーツを一覧で表示|在大綱中顯示組件|在大纲中显示组件|Mostrar a peça na lista|개요에서 조각 보기|Mostra il pezzo nell'elenco|Показать деталь в списке
Move Piece to the Ground|Bajar la pieza al suelo|Poser la pièce au sol|Teil auf den Boden setzen|パーツを地面に下ろす|將組件放到地面|将组件放到地面|Pousar a peça no chão|조각을 바닥에 놓기|Appoggia il pezzo a terra|Поставить деталь на землю
Properties…|Propiedades…|Propriétés…|Eigenschaften…|プロパティ…|屬性…|属性…|Propriedades…|속성…|Proprietà…|Свойства…
Properties|Propiedades|Propriétés|Eigenschaften|プロパティ|屬性|属性|Propriedades|속성|Proprietà|Свойства
Show in Outline|Mostrar en la lista|Montrer dans le plan|In der Übersicht zeigen|一覧で表示|在大綱中顯示|在大纲中显示|Mostrar na lista|개요에서 보기|Mostra nell'elenco|Показать в списке
Go to it on the map|Ir a ella en el mapa|Y aller sur la carte|Auf der Karte zeigen|マップで表示|在地圖上前往|在地图上前往|Ir até ela no mapa|맵에서 보기|Vai al punto sulla mappa|Перейти к ней на карте
Paste here|Pegar aquí|Coller ici|Hier einfügen|ここに貼り付け|貼到這裡|粘贴到这里|Colar aqui|여기에 붙여넣기|Incolla qui|Вставить сюда
Move to the ground|Bajar al suelo|Poser au sol|Auf den Boden setzen|地面に下ろす|放到地面|放到地面|Pousar no chão|바닥에 놓기|Appoggia a terra|Поставить на землю
How it is shown|Cómo se muestra|Affichage|Darstellung|表示のしかた|顯示方式|显示方式|Como é mostrado|표시 방식|Come viene mostrato|Как показывать
Lock|Bloquear|Verrouiller|Sperren|ロック|鎖定|锁定|Bloquear|잠그기|Blocca|Закрепить
Unlock|Desbloquear|Déverrouiller|Entsperren|ロック解除|解除鎖定|解除锁定|Desbloquear|잠금 해제|Sblocca|Открепить
Locked|Bloqueada|Verrouillé|Gesperrt|ロック中|已鎖定|已锁定|Bloqueada|잠김|Bloccato|Закреплено
Show in the editor|Mostrar en el editor|Afficher dans l'éditeur|Im Editor zeigen|エディターで表示|在編輯器中顯示|在编辑器中显示|Mostrar no editor|편집기에서 보이기|Mostra nell'editor|Показать в редакторе
Hide in the editor|Ocultar en el editor|Masquer dans l'éditeur|Im Editor ausblenden|エディターで隠す|在編輯器中隱藏|在编辑器中隐藏|Ocultar no editor|편집기에서 숨기기|Nascondi nell'editor|Скрыть в редакторе
Select all like this|Seleccionar todas las iguales|Sélectionner les semblables|Alle gleichen auswählen|同じものをすべて選択|選取所有相同的|选择所有相同的|Selecionar todas iguais|같은 것 모두 선택|Seleziona tutti gli uguali|Выбрать все такие же
Replace with…|Cambiar por…|Remplacer par…|Ersetzen durch…|置き換え…|替換為…|替换为…|Trocar por…|바꾸기…|Sostituisci con…|Заменить на…
Replace all with…|Cambiar todas por…|Tout remplacer par…|Alle ersetzen durch…|すべて置き換え…|全部替換為…|全部替换为…|Trocar todas por…|모두 바꾸기…|Sostituisci tutti con…|Заменить все на…
Replace With|Cambiar por|Remplacer par|Ersetzen durch|置き換え|替換為|替换为|Trocar por|바꾸기|Sostituisci con|Заменить на
Pick up this picture|Tomar esta imagen|Prendre cette image|Dieses Bild aufnehmen|この絵を拾う|拾取此圖片|拾取此图片|Pegar esta imagem|이 그림 가져오기|Prendi questa immagine|Взять эту картинку
Select all pieces|Seleccionar todas las piezas|Sélectionner toutes les pièces|Alle Teile auswählen|すべてのパーツを選択|選取所有組件|选择所有组件|Selecionar todas as peças|모든 조각 선택|Seleziona tutti i pezzi|Выбрать все детали
Show hidden pieces|Mostrar piezas ocultas|Afficher les pièces masquées|Ausgeblendete Teile zeigen|隠したパーツを表示|顯示隱藏的組件|显示隐藏的组件|Mostrar peças ocultas|숨긴 조각 보이기|Mostra pezzi nascosti|Показать скрытые детали
Rename|Cambiar nombre|Renommer|Umbenennen|名前を変更|重新命名|重命名|Renomear|이름 바꾸기|Rinomina|Переименовать
Stand in the world|De pie en el mundo|Debout dans le monde|Steht in der Welt|世界の中に立つ|立在世界中|立在世界中|De pé no mundo|세계에 서 있기|In piedi nel mondo|Стоит в мире
Turn to the camera|Girar hacia la cámara|Tourné vers la caméra|Dreht sich zur Kamera|カメラの方を向く|轉向鏡頭|转向镜头|Virar para a câmera|카메라 쪽으로 돌기|Girato verso la telecamera|Поворачивается к камере
Face the screen|Mirar a la pantalla|Face à l'écran|Zum Bildschirm gerichtet|画面に正対する|正對螢幕|正对屏幕|De frente para a tela|화면을 마주보기|Rivolto allo schermo|Лицом к экрану
Always look the same|Verse siempre igual|Toujours le même aspect|Sieht immer gleich aus|いつも同じ見た目|始終一樣|始终一样|Sempre com a mesma aparência|항상 똑같이 보이기|Sempre uguale|Всегда выглядит одинаково
The game's setting|El ajuste del juego|Le réglage du jeu|Wie im ganzen Spiel|ゲームの設定|遊戲的設定|游戏的设置|O ajuste do jogo|게임 설정|L'impostazione del gioco|Как во всей игре
`.trim().split("\n").map((row) => row.split("|"));

/** Every English label translated here (the parity test reads this). */
export const STUDIO_KEYS = ROWS.map((r) => r[0]);

export const STUDIO_MESSAGES = Object.fromEntries(
  COLUMNS.map((id, c) => [id, Object.fromEntries(ROWS.map((r) => [r[0], r[c + 1]]))]),
);
