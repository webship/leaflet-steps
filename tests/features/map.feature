@map
Feature: The map
  A map is shown when its tiles in view are loaded and it is at rest. A page with several maps names each one.

  Scenario: The capitals map is shown
    Given I am on "/"
    Then the map should be shown
    And the page should show 1 map
    And the credits of the map should read "Grid tiles drawn by the test app"
    And the map should be centred on 47.5, 7
    And the zoom level of the map should be 4

  Scenario: Two maps on one page
    Given I am on "/two-maps.html"
    Then the page should show 2 maps
    And the "Overview" map should be shown
    And the "Paris sights" map should be shown
    And the "Paris sights" map should have 3 markers
    And the "Overview" map should have no markers
    And the "Overview" map should have 1 shape
    And the zoom level of the "Paris sights" map should be 13

  Scenario: Drag a map
    Given I am on "/two-maps.html"
    Then the "Paris sights" map view should show the marker "Notre-Dame"
    When I drag the "Paris sights" map 300 pixels to the right
    Then the "Paris sights" map view should not show the marker "Notre-Dame"
    And the "Paris sights" map view should show the marker "Eiffel Tower"
    And the "Paris sights" map should be shown
