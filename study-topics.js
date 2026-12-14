/* Numbering for the learning UI, independent of official ticket numbers. */
(function(root){
  'use strict';
  const groups = [
  {
    "id": "basics",
    "number": 1,
    "title": "Основы и обязанности",
    "labels": [
      "Общие положения",
      "Общие обязанности водителей",
      "Применение специальных сигналов",
      "Применение аварийной сигнализации и знака аварийной остановки"
    ]
  },
  {
    "id": "road-signals",
    "number": 2,
    "title": "Знаки, разметка и сигналы",
    "labels": [
      "Дорожные знаки",
      "Дорожная разметка",
      "Сигналы светофора и регулировщика"
    ]
  },
  {
    "id": "movement",
    "number": 3,
    "title": "Манёвры и движение",
    "labels": [
      "Начало движения, маневрирование",
      "Расположение транспортных средств на проезжей части",
      "Скорость движения",
      "Обгон, опережение, встречный разъезд",
      "Остановка и стоянка"
    ]
  },
  {
    "id": "right-of-way",
    "number": 4,
    "title": "Приоритет и сложные участки",
    "labels": [
      "Проезд перекрестков",
      "Пешеходные переходы и места остановок маршрутных транспортных средств",
      "Движение через железнодорожные пути",
      "Движение по автомагистралям",
      "Движение в жилых зонах",
      "Приоритет маршрутных транспортных средств"
    ]
  },
  {
    "id": "vehicle",
    "number": 5,
    "title": "Транспорт и перевозки",
    "labels": [
      "Пользование внешними световыми приборами и звуковыми сигналами",
      "Буксировка механических транспортных средств",
      "Учебная езда и дополнительные требования к движению велосипедистов",
      "Перевозка людей и грузов",
      "Неисправности и условия допуска транспортных средств к эксплуатации"
    ]
  },
  {
    "id": "safety",
    "number": 6,
    "title": "Безопасность, помощь и ответственность",
    "labels": [
      "Безопасность движения и техника управления автомобилем",
      "Оказание доврачебной медицинской помощи",
      "Ответственность водителя"
    ]
  }
];
  const topics = groups.flatMap(group => group.labels.map((label, index) => Object.freeze({
    label, number: group.number + '.' + (index + 1), groupId: group.id,
  })));
  const index = new Map(topics.map(topic => [topic.label, topic]));
  for (const group of groups) { Object.freeze(group.labels); Object.freeze(group); }
  const api = Object.freeze({groups:Object.freeze(groups),topics:Object.freeze(topics),byLabel:label=>index.get(label) || null});
  root.PddStudyTopics = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis === 'object' ? globalThis : this);
